import { Component, HostBinding, Input, NgZone, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MoviApiService, TurnoRespuesta } from '../../services/movi-api.service';
import { float32ArrayAWav } from '../../utils/audio-utils';

// La librería @ricky0123/vad-web se carga por <script> en index.html (CDN), no por
// npm, para evitar conflictos de Vite con los archivos .wasm de onnxruntime-web.
// Queda disponible como un global `vad` en window.
declare const vad: any;

type EstadoLlamada =
  | 'inicio'      // pantalla antes de llamar
  | 'llamando'    // conectando (saludo inicial)
  | 'escuchando'  // escucha continua, esperando que el cliente hable
  | 'pensando'    // esperando respuesta del backend
  | 'hablando'    // reproduciendo la respuesta de Movi
  | 'finalizada';

interface LineaTranscripcion {
  autor: 'cliente' | 'movi';
  texto: string;
  tarjetaRecibo?: { monto: string; periodo: string };
}

@Component({
  selector: 'app-voice-call',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './voice-call.component.html',
  styleUrl: './voice-call.component.css',
})
export class VoiceCallComponent implements OnInit, OnDestroy {
  // true cuando vive dentro del widget flotante (burbuja), false para pantalla completa
  @Input() flotante = false;

  // Cliente logueado (ver home-movil.component.ts -> chat-widget.component.ts). Movi
  // siempre habla con ESTA cuenta - ya no hay selector manual de cliente en la UI.
  @Input() clienteId?: string;

  // true solo cuando esta llamada es la continuación de una transferencia desde otro
  // canal (ver chat-widget.component.ts) - arranca sola, sin esperar el click en
  // "Llamar a Movi". En el resto de los casos queda en false, flujo manual de siempre.
  @Input() autoIniciar = false;

  // Texto de lo que el cliente ya venía preguntando en el canal anterior (ej.
  // WhatsApp). Si viene seteado, se agrega como primera línea del transcript antes del
  // saludo real de Movi, para que la llamada se vea como una continuación y no como
  // un inicio desde cero.
  @Input() mensajeContinuidad: string | null = null;

  // Refleja el input en una clase del propio elemento <app-voice-call>, para que el
  // CSS pueda anular el tamaño de pantalla completa también a nivel de :host.
  @HostBinding('class.flotante') get hostFlotante(): boolean {
    return this.flotante;
  }

  estado: EstadoLlamada = 'inicio';
  transcripcion: LineaTranscripcion[] = [];
  duracionSegundos = 0;
  errorMensaje: string | null = null;
  textoEscrito = '';
  private tarjetaMostrada = false;

  // Encuesta de cierre (puntaje + personalización), mostrada en la vista 'finalizada'.
  encuestaEnviada = false;
  puntajeSeleccionado: number | null = null;
  estiloSeleccionado: 'concreto' | 'explicado' | null = null;
  tonoSeleccionado: 'formal' | 'informal' | null = null;

  // true cuando la llamada terminó porque se derivó a un asesor humano (en vez de una
  // despedida normal) - la vista 'finalizada' muestra un aviso distinto para que no
  // parezca que la app "se cortó sola" después de que Movi dijo que iba a transferir.
  derivadoAAsesor = false;

  // Pastillas de sugerencias: preguntas rápidas para cuando no se sabe qué preguntar
  // (útil en la demo en vivo si el jurado se queda en blanco).
  readonly sugerencias = [
    '¿Por qué subió mi recibo?',
    '¿Cuándo tengo que pagar?',
    'Quiero hablar con un asesor',
  ];

  private sesionId: string | null = null;
  private vad: any = null;
  private cronometro: any = null;
  private audioPlayer = new Audio();
  private resolveAudioActual: (() => void) | null = null;

  // Timestamp de cuándo arrancó el VAD (micrófono "prendido" escuchando) - se usa
  // solo para loguear en consola cuánto tiempo estuvo activo al terminar la llamada.
  private vadIniciadoEn: number | null = null;

  // Timer del debounce de barge-in: se cancela si el sonido resulta ser un
  // falso positivo (onVADMisfire) antes de llegar a pausar el audio.
  private pendienteInterrupcion: any = null;

  // true mientras el audio de Movi está en PAUSA (no cancelado) esperando ver si
  // el sonido detectado era una interrupción real o solo ruido ambiental.
  private respuestaEnPausa = false;

  // Contador de turno: se incrementa al iniciar cada turno nuevo (voz o texto). Si la
  // continuación de un turno viejo se reanuda después (ej. el onended de un audio ya
  // superado, resumido tras un barge-in fantasma), compara su token capturado contra
  // este contador para detectar que perdió la carrera y abortar sin tocar estado/transcripción.
  private turnoActual = 0;

  constructor(private api: MoviApiService, private ngZone: NgZone) {}

  ngOnInit() {
    if (this.autoIniciar && this.estado === 'inicio') {
      this.iniciarLlamada();
    }
  }


  get etiquetaEstado(): string {
    switch (this.estado) {
      case 'inicio': return 'Listo para llamar';
      case 'llamando': return 'Conectando...';
      case 'escuchando': return 'Te escucho... habla cuando quieras';
      case 'pensando': return this.mensajePensando;
      case 'hablando': return 'Movi (puedes interrumpir hablando)';
      case 'finalizada': return 'Llamada finalizada';
      default: return '';
    }
  }

  // Mensaje mostrado durante 'pensando' - se recalcula antes de cada turno (ver
  // calcularMensajePensando). Empieza en el default porque en el turno de voz no
  // conocemos el texto hasta que el backend transcribe y responde.
  mensajePensando = 'Movi está buscando información...';

  // Frases alternativas según de qué habla la consulta, para que 'pensando' no diga
  // siempre lo mismo sin importar la pregunta. Coincide a grandes rasgos con las listas
  // PALABRAS_RECIBO / PALABRAS_CANCELACION del backend (app/routers/voice.py).
  private static readonly FRASES_PENSANDO: { palabras: string[]; frase: string }[] = [
    { palabras: ['recibo', 'factura', 'monto', 'cobro', 'cargo', 'deuda', 'facturacion', 'cuanto'],
      frase: 'Movi está revisando tu recibo...' },
    { palabras: ['cancelar', 'dar de baja', 'darme de baja', 'anular'],
      frase: 'Movi está gestionando tu solicitud...' },
    { palabras: ['asesor', 'humano', 'persona', 'hablar con alguien'],
      frase: 'Movi está conectándote con un asesor...' },
    { palabras: ['plan', 'promocion', 'descuento', 'oferta'],
      frase: 'Movi está revisando tu plan...' },
  ];
  private static readonly FRASE_PENSANDO_DEFAULT = 'Movi está buscando información...';

  /**
   * Elige la frase de 'pensando' según el texto de la consulta. Sin texto (turno de
   * voz, donde todavía no tenemos la transcripción) o sin match, usa el default.
   */
  private calcularMensajePensando(texto?: string): string {
    if (!texto) return VoiceCallComponent.FRASE_PENSANDO_DEFAULT;
    const sinTildes = texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');
    const match = VoiceCallComponent.FRASES_PENSANDO.find(({ palabras }) =>
      palabras.some((p) => sinTildes.includes(p))
    );
    return match?.frase ?? VoiceCallComponent.FRASE_PENSANDO_DEFAULT;
  }

  get duracionFormateada(): string {
    const min = Math.floor(this.duracionSegundos / 60).toString().padStart(2, '0');
    const seg = (this.duracionSegundos % 60).toString().padStart(2, '0');
    return `${min}:${seg}`;
  }

  async iniciarLlamada() {
    // Token capturado ANTES de que exista sesión: si un turno real arranca y termina
    // (ej. un barge-in durante el saludo que deriva a un asesor) mientras el audio del
    // saludo todavía suena, este valor ya quedó viejo y el tail de abajo no debe pisar
    // el estado que dejó ese turno más nuevo.
    const miTurno = this.turnoActual;
    this.errorMensaje = null;
    this.estado = 'llamando';
    this.transcripcion = [];
    if (this.mensajeContinuidad) {
      // Se muestra como si fuera lo último que el cliente escribió, para que el
      // transcript se lea como la continuación de la conversación con Bot Lucía.
      this.transcripcion.push({ autor: 'cliente', texto: this.mensajeContinuidad });
    }
    this.tarjetaMostrada = false;
    this.encuestaEnviada = false;
    this.puntajeSeleccionado = null;
    this.estiloSeleccionado = null;
    this.tonoSeleccionado = null;
    this.derivadoAAsesor = false;

    try {
      const inicio = await this.api.iniciarLlamada(this.clienteId ?? 'jorge');
      this.sesionId = inicio.sesion_id;
      this.transcripcion.push({ autor: 'movi', texto: inicio.saludo_texto });

      this.iniciarCronometro();
      this.estado = 'hablando';
      await this.iniciarEscuchaContinua(); // el VAD ya puede detectar interrupciones desde ahora

      if (inicio.saludo_audio_url) {
        await this.reproducirAudio(this.api.urlAudioCompleta(inicio.saludo_audio_url));
      } else {
        this.errorMensaje = 'El audio no está disponible en este momento, pero podés seguir por texto.';
      }

      if (this.estaFinalizada()) return;
      if (miTurno !== this.turnoActual) return; // un turno real ya arrancó y terminó durante el saludo
      this.estado = 'escuchando';
    } catch (e) {
      if (miTurno !== this.turnoActual) return;
      this.errorMensaje = 'No se pudo conectar con Movi. Revisa que el backend esté corriendo y que diste permiso al micrófono.';
      this.estado = 'inicio';
    }
  }

  /**
   * Arranca la escucha continua (VAD): detecta automáticamente cuándo el cliente
   * empieza y termina de hablar, sin necesidad de un botón. También permite
   * "barge-in": si el cliente habla mientras Movi está respondiendo, la pausa -
   * y si resulta ser solo ruido (no una pregunta real), retoma justo donde quedó.
   */
  private async iniciarEscuchaContinua() {
    if (this.vad) return; // ya está corriendo

    this.vad = await vad.MicVAD.new({
      onnxWASMBasePath: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/',
      baseAssetPath: 'https://cdn.jsdelivr.net/npm/@ricky0123/vad-web@0.0.30/dist/',

      // Umbrales estrictos: reducen falsos positivos con ruido ambiental (golpes,
      // tonos de llamada, voces de fondo breves) que no son el cliente hablando.
      // Defaults verificados contra el bundle publicado de @ricky0123/vad-web@0.0.30
      // (no son los que trae la documentación de memoria, son los reales del código).
      positiveSpeechThreshold: 0.65, // default librería: 0.3 - confianza (0-1) mínima para contar un frame como voz
      negativeSpeechThreshold: 0.5,  // default librería: 0.25 - confianza por debajo de la cual se considera silencio (debe ser <= positiveSpeechThreshold)
      minSpeechFrames: 8,            // default librería: ~4 (minSpeechMs:400) - frames sostenidos mínimos para contar como habla real, filtra blips
      redemptionMs: 1400,            // default librería: 1400 - silencio que debe pasar DESPUÉS de hablar para dar el segmento por terminado (pausas cortas a mitad de una frase no la cortan)
      preSpeechPadMs: 800,           // default librería: 800 - cuánto audio ANTES del inicio detectado se incluye, para no perder la primera sílaba
      submitUserSpeechOnPause: false, // default librería: false - si fuera true, llamar vad.pause() a mitad de una frase la enviaría igual como si hubiera terminado (no queremos eso al colgar)

      // vad-web (onnxruntime-web, WASM) invoca estos callbacks fuera de la zona de
      // Angular - sin ngZone.run(), los cambios de estado que disparan (ej. cerrar la
      // llamada al detectar la despedida) quedan aplicados pero la vista no se
      // re-renderiza hasta que ocurra algún otro evento parcheado por zone.js. Por

      onSpeechStart: () => {
        this.ngZone.run(() => {
          // No pausamos todavía: esperamos un margen breve. Si el sonido resulta
          // ser un ruido corto, onVADMisfire lo cancela antes de pausar nada.
          if (this.estado === 'hablando') {
            this.pendienteInterrupcion = setTimeout(() => {
              this.pendienteInterrupcion = null;
              this.pausarTemporalmente();
            }, 450);
          }
        });
      },

      onSpeechEnd: (audio: Float32Array) => {
        this.ngZone.run(() => {
          if (this.estaFinalizada()) return;

          if (this.pendienteInterrupcion) {
            clearTimeout(this.pendienteInterrupcion);
            this.pendienteInterrupcion = null;
          }

          if (this.respuestaEnPausa) {
            const duracionSegundosAudio = audio.length / 16000;

            // Sonido muy breve: más probable que sea ruido ambiental que una
            // pregunta real - retomamos la explicación exactamente donde quedó.
            if (duracionSegundosAudio < 0.6) {
              this.reanudarRespuestaPausada();
              return;
            }

            // Sonido sostenido: asumimos que es una interrupción real y
            // descartamos definitivamente el audio pausado.
            this.cancelarRespuestaPausada();
          }

          if (this.estado !== 'escuchando' && this.estado !== 'hablando') return;

          const audioBlob = float32ArrayAWav(audio, 16000);
          this.enviarGrabacion(audioBlob);
        });
      },

      // Se dispara con ruidos muy cortos que no llegan a ser habla real.
      onVADMisfire: () => {
        this.ngZone.run(() => {
          if (this.pendienteInterrupcion) {
            clearTimeout(this.pendienteInterrupcion);
            this.pendienteInterrupcion = null;
          }
          if (this.respuestaEnPausa) {
            this.reanudarRespuestaPausada();
          }
        });
      },
    });

    this.vad.start();
    this.vadIniciadoEn = Date.now();
    console.log('[VAD] Micrófono prendido, escuchando...');
  }

  private estaFinalizada(): boolean {
    return this.estado === 'finalizada';
  }

  private async enviarGrabacion(audioBlob: Blob) {
    if (!this.sesionId) return;
    const miTurno = ++this.turnoActual;

    this.mensajePensando = this.calcularMensajePensando(); // sin texto todavía: usa el default
    this.estado = 'pensando';

    try {
      const resultado = await this.api.enviarTurno(this.sesionId, audioBlob);
      if (this.estaFinalizada()) return; // colgaron mientras esperábamos la respuesta
      if (miTurno !== this.turnoActual) return; // un turno más nuevo ya nos superó

      // El backend ya cerró la sesión (despedida detectada o derivación a un asesor) -
      // pausamos el VAD YA, antes de reproducir el audio de cierre, para que no capte su
      // propia respuesta como un nuevo turno (barge-in fantasma) mientras suena.
      const terminaLlamada = resultado.finalizar_llamada || resultado.derivar_asesor;
      if (terminaLlamada) this.vad?.pause();

      await this.mostrarYReproducirRespuesta(resultado);
      if (this.estaFinalizada()) return; // colgaron mientras se reproducía el audio
      if (miTurno !== this.turnoActual) return; // idem: no pisar el estado de un turno más nuevo

      if (terminaLlamada) {
        this.derivadoAAsesor = !!resultado.derivar_asesor;
        this.finalizarLlamada();
        return;
      }

      this.estado = 'escuchando'; // el VAD sigue corriendo solo, no hace falta reiniciar nada
    } catch (e) {
      if (this.estaFinalizada()) return;
      if (miTurno !== this.turnoActual) return;
      this.errorMensaje = 'Hubo un problema procesando tu consulta. Intenta de nuevo.';
      this.estado = 'escuchando';
    }
  }

  usarSugerencia(texto: string) {
    this.textoEscrito = texto;
    this.enviarTexto();
  }

  async enviarTexto() {
    const texto = this.textoEscrito.trim();
    if (!texto || !this.sesionId) return;
    const miTurno = ++this.turnoActual;

    if (this.pendienteInterrupcion) {
      clearTimeout(this.pendienteInterrupcion);
      this.pendienteInterrupcion = null;
    }

    // Escribir es siempre una interrupción real y deliberada - se cancela
    // definitivamente cualquier respuesta pausada o en curso.
    if (this.respuestaEnPausa) {
      this.cancelarRespuestaPausada();
    } else if (this.estado === 'hablando') {
      this.interrumpirAudio();
    }

    this.transcripcion.push({ autor: 'cliente', texto });
    this.textoEscrito = '';
    this.mensajePensando = this.calcularMensajePensando(texto);
    this.estado = 'pensando';

    try {
      const resultado = await this.api.enviarTurnoTexto(this.sesionId, texto);
      if (this.estaFinalizada()) return;
      if (miTurno !== this.turnoActual) return;

      const terminaLlamada = resultado.finalizar_llamada || resultado.derivar_asesor;
      if (terminaLlamada) this.vad?.pause();

      await this.mostrarYReproducirRespuesta(resultado, /* yaMostroTranscripcion */ true);
      if (this.estaFinalizada()) return;
      if (miTurno !== this.turnoActual) return;

      if (terminaLlamada) {
        this.derivadoAAsesor = !!resultado.derivar_asesor;
        this.finalizarLlamada();
        return;
      }

      this.estado = 'escuchando';
    } catch (e) {
      if (this.estaFinalizada()) return;
      if (miTurno !== this.turnoActual) return;
      this.errorMensaje = 'Hubo un problema procesando tu consulta. Intenta de nuevo.';
      this.estado = 'escuchando';
    }
  }

  private async mostrarYReproducirRespuesta(resultado: TurnoRespuesta, yaMostroTranscripcion = false) {
    if (!yaMostroTranscripcion) {
      this.transcripcion.push({ autor: 'cliente', texto: resultado.transcripcion_cliente });
    }

    // La tarjeta de recibo se muestra UNA sola vez por llamada (la primera vez que
    // tengamos el monto disponible), para no repetirla en cada respuesta.
    const mostrarTarjetaAhora = !this.tarjetaMostrada && !!resultado.monto_actual;
    if (mostrarTarjetaAhora) this.tarjetaMostrada = true;

    this.transcripcion.push({
      autor: 'movi',
      texto: resultado.respuesta_texto,
      tarjetaRecibo: mostrarTarjetaAhora
        ? { monto: resultado.monto_actual!, periodo: resultado.periodo_actual || '' }
        : undefined,
    });

    this.estado = 'hablando';
    if (resultado.respuesta_audio_url) {
      await this.reproducirAudio(this.api.urlAudioCompleta(resultado.respuesta_audio_url));
    } else {
      // El TTS falló del lado del backend - el cliente ya ve el texto en el chat,
      // así que la conversación sigue sin interrumpirse por completo.
      this.errorMensaje = 'No se pudo generar el audio de esta respuesta, pero el texto está arriba.';
      await new Promise((resolve) => setTimeout(resolve, 400)); // pequeña pausa antes de volver a escuchar
    }
  }

  private reproducirAudio(url: string): Promise<void> {
    return new Promise((resolve) => {
      this.resolveAudioActual = resolve;
      this.audioPlayer.src = url;
      this.audioPlayer.onended = () => {
        this.resolveAudioActual = null;
        resolve();
      };
      this.audioPlayer.play().catch(() => {
        this.resolveAudioActual = null;
        resolve();
      });
    });
  }

  /**
   * Pausa el audio SIN perder la posición (a diferencia de interrumpirAudio).
   * Se usa cuando detectamos un posible barge-in, pero todavía no sabemos si es
   * una interrupción real o solo ruido - así podemos retomar si era ruido.
   */
  private pausarTemporalmente() {
    if (this.estado !== 'hablando') return;
    this.audioPlayer.pause(); // conserva audioPlayer.currentTime
    this.respuestaEnPausa = true;
    this.estado = 'escuchando';
  }

  /** Retoma la respuesta pausada exactamente donde quedó (era ruido, no una pregunta real). */
  private reanudarRespuestaPausada() {
    if (!this.respuestaEnPausa) return;
    this.respuestaEnPausa = false;
    this.estado = 'hablando';
    this.audioPlayer.play().catch(() => {});
  }

  /** Descarta definitivamente la respuesta pausada (sí era una interrupción real). */
  private cancelarRespuestaPausada() {
    this.respuestaEnPausa = false;
    this.interrumpirAudio();
  }

  /** Corta en seco el audio que esté sonando y resetea su posición (colgar, o cancelar de verdad). */
  private interrumpirAudio() {
    this.audioPlayer.pause();
    this.audioPlayer.currentTime = 0;
    if (this.resolveAudioActual) {
      this.resolveAudioActual();
      this.resolveAudioActual = null;
    }
  }

  async enviarEncuesta() {
    if (!this.sesionId || !this.puntajeSeleccionado) return;

    try {
      await this.api.registrarEncuesta(
        this.sesionId,
        this.puntajeSeleccionado,
        this.estiloSeleccionado ?? undefined,
        this.tonoSeleccionado ?? undefined
      );
      this.encuestaEnviada = true;
    } catch (e) {
      this.errorMensaje = 'No se pudo registrar tu respuesta, pero gracias igual.';
    }
  }

  finalizarLlamada() {
    this.estado = 'finalizada';
    this.detenerTodo();

    // Avisamos al backend para que libere la sesión (no bloqueamos la UI esperando esto).
    if (this.sesionId) {
      this.api.finalizarSesion(this.sesionId).catch(() => {
        // Si falla (ej. backend ya no responde), no es crítico: la sesión igual
        // se limpiaría eventualmente si se reinicia el servidor.
      });
    }
  }

  private iniciarCronometro() {
    this.duracionSegundos = 0;
    this.cronometro = setInterval(() => this.duracionSegundos++, 1000);
  }

  private detenerTodo() {
    clearInterval(this.cronometro);

    if (this.pendienteInterrupcion) {
      clearTimeout(this.pendienteInterrupcion);
      this.pendienteInterrupcion = null;
    }
    this.respuestaEnPausa = false;

    this.vad?.pause();
    this.vad?.destroy();
    this.vad = null;

    if (this.vadIniciadoEn !== null) {
      const segundos = ((Date.now() - this.vadIniciadoEn) / 1000).toFixed(1);
      console.log(`[VAD] Micrófono apagado - estuvo escuchando ${segundos}s.`);
      this.vadIniciadoEn = null;
    }

    this.interrumpirAudio();
    this.audioPlayer.src = '';
  }

  ngOnDestroy() {
    this.detenerTodo();
    if (this.sesionId && !this.estaFinalizada()) {
      this.api.finalizarSesion(this.sesionId).catch(() => {});
    }
  }
}

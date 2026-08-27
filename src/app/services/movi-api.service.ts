import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface InicioLlamada {
  sesion_id: string;
  saludo_texto: string;
  saludo_audio_url?: string;
}

export interface CargoDetalle {
  concepto: string;
  grupo: string;
  monto: string;
}

export interface PerfilCliente {
  nombre: string;
  plan: string;
  monto_actual: string;
  periodo_actual: string;
  monto_anterior: string;
  periodo_anterior: string;
  estado_deuda?: string;
  financial_account?: number;
  cargos_detalle?: CargoDetalle[];
  // Solo presentes en clientes del dataset real (ver app/data/dataset_real.py) - los
  // clientes sintéticos de demo (clientes_demo.py) no traen estos campos.
  numero_recibo?: string;
  fecha_vencimiento?: string;
  dia_facturacion?: string;
  antiguedad_cliente?: string;
  servicios_contratados?: string;
  monto_neto_periodo?: string;
  igv_periodo?: string;
}

export interface TurnoHistorial {
  role: 'user' | 'assistant';
  content: string;
}

export interface ConversacionPrevia {
  sesion_id: string;
  iniciada_en: string;
  finalizada_en: string | null;
  cantidad_turnos: number;
  historial: TurnoHistorial[];
}

export interface ConversacionesCliente {
  resumen_historial: string | null;
  conversaciones: ConversacionPrevia[];
}

export interface TurnoRespuesta {
  sesion_id: string;
  transcripcion_cliente: string;
  respuesta_texto: string;
  respuesta_audio_url?: string;
  monto_actual?: string | null;
  periodo_actual?: string | null;
  derivar_asesor?: boolean;
  finalizar_llamada?: boolean;
}

@Injectable({ providedIn: 'root' })
export class MoviApiService {
  // Ajusta esto si tu backend corre en otra URL/puerto
  // Vacío = relativo al origen actual. El proxy (proxy.conf.json) redirige
  // /voice/* al backend real en localhost:8000. Esto permite probar desde el
  // celular con un solo túnel de ngrok, sin problemas de contenido mixto.
  private readonly BASE_URL = '';

  constructor(private http: HttpClient) {}

  iniciarLlamada(clienteId: string = 'jorge'): Promise<InicioLlamada> {
    return firstValueFrom(
      this.http.post<InicioLlamada>(
        `${this.BASE_URL}/voice/iniciar?cliente_id=${encodeURIComponent(clienteId)}`,
        {}
      )
    );
  }

  enviarTurno(sesionId: string, audioBlob: Blob): Promise<TurnoRespuesta> {
    const formData = new FormData();
    // El backend espera un archivo llamado "audio"
    formData.append('audio', audioBlob, 'turno.wav');

    return firstValueFrom(
      this.http.post<TurnoRespuesta>(
        `${this.BASE_URL}/voice/turno/${sesionId}`,
        formData
      )
    );
  }

  enviarTurnoTexto(sesionId: string, texto: string): Promise<TurnoRespuesta> {
    return firstValueFrom(
      this.http.post<TurnoRespuesta>(
        `${this.BASE_URL}/voice/turno-texto/${sesionId}`,
        { texto }
      )
    );
  }

  finalizarSesion(sesionId: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.BASE_URL}/voice/sesion/${sesionId}`)
    );
  }

  registrarEncuesta(
    sesionId: string,
    puntaje: number,
    estiloRespuesta?: 'concreto' | 'explicado',
    tono?: 'formal' | 'informal'
  ): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(`${this.BASE_URL}/voice/sesion/${sesionId}/encuesta`, {
        puntaje,
        estilo_respuesta: estiloRespuesta,
        tono,
      })
    );
  }

  obtenerCliente(clienteId: string): Promise<PerfilCliente> {
    return firstValueFrom(
      this.http.get<PerfilCliente>(`${this.BASE_URL}/clientes/${encodeURIComponent(clienteId)}`)
    );
  }

  obtenerConversaciones(clienteId: string, limite = 10): Promise<ConversacionesCliente> {
    return firstValueFrom(
      this.http.get<ConversacionesCliente>(
        `${this.BASE_URL}/clientes/${encodeURIComponent(clienteId)}/conversaciones?limite=${limite}`
      )
    );
  }

  urlAudioCompleta(rutaRelativa: string): string {
    return `${this.BASE_URL}${rutaRelativa}`;
  }
}

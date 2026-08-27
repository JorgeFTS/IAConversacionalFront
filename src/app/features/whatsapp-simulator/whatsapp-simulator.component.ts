import { Component, ElementRef, ViewChild, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-whatsapp-simulator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './whatsapp-simulator.component.html',
  styleUrl: './whatsapp-simulator.component.css'
})
export class WhatsAppSimulatorComponent {
  @Output() closeWhatsApp = new EventEmitter<void>(); // <-- Emite evento al padre
  // Se emite cuando el cliente toca "Continuar con Movi" en el mensaje de derivación -
  // a diferencia de closeWhatsApp, esto le dice al padre "andá a Movi", no solo "cerrá".
  @Output() irAMovi = new EventEmitter<{ idCliente: string }>();
  @ViewChild('chatBody') chatBody!: ElementRef;

  newMessage: string = '';
  currentTime: string = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Guion simplificado: 'pedir-id' espera que el cliente escriba su número de
  // identidad (primer mensaje de texto libre), 'menu' ya lo identificó y espera que
  // elija una opción del árbol de botones.
  private pasoActual: 'pedir-id' | 'menu' = 'pedir-id';
  private idCliente = '';

  // Contactos decorativos para que la barra lateral se vea como una lista de chats real
  // (no son funcionales, solo dan contexto visual de "esto es WhatsApp Web de verdad").
  contactosDecorativos = [
    { inicial: 'F', nombre: 'Familia 👨‍👩‍👧', hora: 'ayer', preview: 'Mamá: Nos vemos el domingo' },
    { inicial: 'J', nombre: 'Juan Pérez', hora: '10:42 a. m.', preview: 'Todo listo para la reunión' },
    { inicial: 'T', nombre: 'Trabajo - Equipo', hora: 'lun.', preview: 'Ana: Subí el archivo al drive' },
  ];

  // Mensajes predefinidos
  messages: any[] = [
    {
      type: 'outgoing',
      text: '¡Hola! Vengo de la web y tengo una consulta...',
      time: '11:05 a. m.',
      read: true
    },
    {
      type: 'sticker',
      text: '🤖 ⚽ 🏆',
      banner: '¡El fútbol vuelve a casa! 💙',
      time: '11:05 a. m.'
    },
    {
      type: 'incoming',
      text: '⚽ ¡ Bienvenid@ a Movistar! <span class="bold">El fútbol vuelve a casa</span> para que vivas cada partido desde tu <span class="bold">Movistar TV</span> 💙',
      time: '11:05 a. m.'
    },
    {
      type: 'incoming',
      text: 'Por favor, ingresa tu número de identidad. Asegúrate de que sea correcto ✉️',
      time: '11:05 a. m.'
    }
  ];

  constructor() {}

  goBack() {
    this.closeWhatsApp.emit();
  }

  toggleActionButton(): string {
    return this.newMessage.trim() !== '' ? 'bi-send' : 'bi-mic';
  }

  handleAction() {
    if (this.newMessage.trim() !== '') {
      this.sendMessage();
    } else {
      alert('🎙️ Grabar nota de voz... (Simulación)');
    }
  }

  sendMessage() {
    const text = this.newMessage.trim();
    if (text === '') return;

    this.messages.push({
      type: 'outgoing',
      text: text,
      time: this.horaActual(),
      read: true
    });
    this.newMessage = '';
    this.scrollToBottom();

    if (this.pasoActual === 'pedir-id') {
      this.idCliente = text;
      this.pasoActual = 'menu';
      this.responderConDelay(() => {
        this.pushIncoming('¡Gracias! Ya identifiqué tu cuenta ✅');
        this.responderConDelay(() => {
          this.pushIncoming('¿En qué te podemos ayudar hoy?', [
            { label: '🧾 Mi recibo / factura', accion: 'facturacion' },
            { label: '🔧 Soporte técnico', accion: 'soporte' },
          ]);
        }, 700);
      }, 700);
    }
  }

  // Click en un botón de respuesta rápida (quick reply) dentro de un mensaje entrante.
  elegirOpcion(msg: any, opcion: { label: string; accion: string }) {
    if (msg.botonesDeshabilitados) return;
    msg.botonesDeshabilitados = true;

    if (opcion.accion === 'ir-movi') {
      // Botón CTA tipo deep link de WhatsApp Business: no genera una burbuja de
      // respuesta, dispara directo la transferencia hacia Movi.
      this.irAMovi.emit({ idCliente: this.idCliente });
      return;
    }

    this.messages.push({ type: 'outgoing', text: opcion.label, time: this.horaActual(), read: true });
    this.scrollToBottom();

    if (opcion.accion === 'facturacion') {
      this.responderConDelay(() => {
        this.pushIncoming('Entiendo, tu consulta es sobre facturación 🧾');
        this.responderConDelay(() => {
          this.pushIncoming(
            'Para ayudarte con tu recibo, continúa con Movi en la App Mi Movistar 📲',
            [{ label: 'Continuar con Movi →', accion: 'ir-movi' }]
          );
        }, 700);
      }, 700);
    } else {
      this.responderConDelay(() => {
        this.pushIncoming('Esa opción todavía no está disponible en esta demo 🙂');
      });
    }
  }

  private pushIncoming(text: string, botones?: { label: string; accion: string }[]) {
    this.messages.push({ type: 'incoming', text, time: this.horaActual(), botones });
    this.scrollToBottom();
  }

  private responderConDelay(fn: () => void, ms = 700) {
    setTimeout(fn, ms);
  }

  private horaActual(): string {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  scrollToBottom() {
    setTimeout(() => {
      if (this.chatBody) {
        this.chatBody.nativeElement.scrollTop = this.chatBody.nativeElement.scrollHeight;
      }
    }, 100);
  }
}

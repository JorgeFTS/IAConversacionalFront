import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { VoiceCallComponent } from '../voice-call/voice-call.component';

@Component({
  selector: 'app-chat-widget',
  standalone: true,
  imports: [CommonModule, VoiceCallComponent],
  templateUrl: './chat-widget.component.html',
  styleUrl: './chat-widget.component.css',
})
export class ChatWidgetComponent {
  // Si es false, no se muestra la burbuja propia (se abre desde otro botón externo, ej. el menú de canales)
  @Input() mostrarBoton = true;
  // Cliente logueado (ver home-movil.component.ts), se propaga a la llamada de voz.
  @Input() clienteId?: string;

  abierto = false;

  // Cuando la apertura viene de una transferencia (ej. WhatsApp), estos dos datos le
  // dicen a voice-call que arranque la llamada sola y que arrastre el mensaje de
  // continuidad al transcript - ver abrirConContinuidad().
  autoIniciarLlamada = false;
  mensajeContinuidad: string | null = null;

  toggle() {
    this.abierto = !this.abierto;
  }

  abrir() {
    this.abierto = true;
  }

  cerrar() {
    this.abierto = false;
  }

  // Apertura automática desde una transferencia de otro canal (ver
  // recibo-page.component.ts). A diferencia de abrir(), esto además le indica a
  // voice-call que no espere el click en "Llamar a Movi".
  abrirConContinuidad(mensaje: string) {
    this.mensajeContinuidad = mensaje;
    this.autoIniciarLlamada = true;
    this.abierto = true;
  }
}
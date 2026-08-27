import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule, NgOptimizedImage } from '@angular/common';

@Component({
  selector: 'app-widget-canales',
  standalone: true,
  imports: [CommonModule, NgOptimizedImage],
  templateUrl: './widget-canales.component.html',
  styleUrl: './widget-canales.component.css'
})
export class WidgetCanalesComponent {
  // true cuando el panel de Movi ya está abierto (vive en otro componente hermano) -
  // así el botón flotante, que es el único visible en pantalla, sabe que debe cerrarlo
  // en vez de abrir el panel de canales encima.
  @Input() claraAbierta = false;

  @Output() openMovi = new EventEmitter<void>();
  @Output() openWhatsApp = new EventEmitter<void>();
  @Output() cerrarMovi = new EventEmitter<void>();

  isOpen = false;

  toggleWidget() {
    if (this.claraAbierta) {
      this.cerrarMovi.emit();
      return;
    }
    this.isOpen = !this.isOpen;
  }

  openChannel(channel: string) {
    console.log('Canal abierto:', channel);
    this.isOpen = false;

    switch (channel) {
      case 'Movi':
        this.openMovi.emit();
        break;
      case 'WhatsApp Bot Lucía':
        this.openWhatsApp.emit(); // <-- EMITE EVENTO
        break;
      case '104':
        alert('📞 Llamando al 104... (Simulación)');
        break;
      case 'Cita Presencial':
        alert('🏪 Agendando cita en tienda... (Simulación)');
        break;
      default:
        break;
    }
  }

  closePanel() {
    if (this.isOpen) {
      this.isOpen = false;
    }
  }
}

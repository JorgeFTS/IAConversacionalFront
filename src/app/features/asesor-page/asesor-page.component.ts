import { Component, Input, OnInit, Output, EventEmitter } from '@angular/core';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { MoviApiService } from '../../services/movi-api.service';

@Component({
  selector: 'app-asesor-page',
  standalone: true,
  imports: [CommonModule, NgOptimizedImage],
  templateUrl: './asesor-page.component.html',
  styleUrl: './asesor-page.component.css'
})
export class AsesorPageComponent implements OnInit {
  @Output() logout = new EventEmitter<void>();

  // Cliente cuyo caso se muestra en el dashboard. Por ahora no hay una cola real de
  // hand-offs - se usa el mismo cliente demo real que el resto de la app hasta que exista
  // un flujo real de derivación que asigne casos a un asesor.
  @Input() clienteId = 'real_mora_recurrente';

  constructor(private api: MoviApiService) {}

  ngOnInit() {
    this.api.obtenerConversaciones(this.clienteId)
      .then((datos) => {
        this.handoff.resumen = datos.resumen_historial
          ?? 'Este cliente no tiene llamadas anteriores registradas con Movi todavía.';

        const ultima = datos.conversaciones[0];
        if (ultima && ultima.historial.length > 0) {
          this.transcripcion = ultima.historial.map((turno) => ({
            autor: turno.role === 'user' ? 'user' : 'bot',
            texto: turno.content,
          }));
        }
      })
      .catch((error) => {
        // Si el backend no responde, el dashboard se queda con los datos de ejemplo -
        // no rompemos la demo por esto (mismo criterio que home-movil/recibo-page).
        console.warn('No se pudo cargar el resumen/transcripción real:', error);
      });
  }

  // Datos del asesor
  asesorNombre = 'Carlos Mendoza';
  asesorCodigo = 'ASE-8841';
  mesa = 'Facturación Móvil';

  // Datos del cliente (simulados)
  cliente = {
    nombre: 'Fabricio Grimaldo Cruz',
    codigo: 'CLI-123456789',
    telefono: '987 654 321',
    plan: 'Plan Mi Movistar Ilimitado S/ 115.00',
    deuda: 'S/ 145.00',
    vencimiento: '20 de Agosto, 2026'
  };

  // Historial de recibos
  historialRecibos = [
    { periodo: 'Junio 2026', emision: '16/05/2026', estado: 'Pagado', total: 'S/ 115.00', pagado: true },
    { periodo: 'Julio 2026', emision: '16/06/2026', estado: 'Pagado', total: 'S/ 115.00', pagado: true },
    { periodo: 'Agosto 2026', emision: '16/07/2026', estado: 'Pendiente', total: 'S/ 145.00', pagado: false }
  ];

  // Desglose del recibo actual
  desgloseRecibo = [
    { concepto: 'Cargo Fijo Plan Ilimitado', tipo: 'Afecto IGV', monto: 'S/ 115.00', destacado: false },
    { concepto: 'Descuento Promocional', tipo: 'Expirado -S/ 20.00', monto: 'S/ 0.00', destacado: true },
    { concepto: 'Bolsa Adicional 5GB', tipo: 'Consumo +S/ 10.00', monto: 'S/ 10.00', destacado: true },
    { concepto: 'Ajuste / Prorrateo', tipo: 'Inafecto', monto: 'S/ 0.00', destacado: false }
  ];

  // Datos del hand-off
  handoff = {
    resumen: 'El cliente consulta por un incremento de S/ 30.00 en su último recibo.',
    causa: 'Fin de promoción de S/ 20.00 + Compra de Bolsa Adicional de Datos S/ 10.00.',
    friccion: 'El cliente indica no reconocer la activación de la bolsa de datos adicional.'
  };

  // Transcripción (simulada)
  transcripcion = [
    { autor: 'user', texto: '¡Hola! Vengo de la web y tengo una consulta...' },
    { autor: 'bot', texto: '⚽ ¡Bienvenid@ a Movistar! Por favor, ingresa tu Código de Cliente.' },
    { autor: 'user', texto: 'CLI-123456789' },
    { autor: 'bot', texto: 'Tu recibo de Agosto es de S/ 145.00. Presenta un aumento de S/ 30.00 respecto a Julio debido a la finalización de un descuento de S/ 20 y una Bolsa de Datos S/ 10.' },
    { autor: 'user', texto: 'Yo no pedí ninguna bolsa de datos, quiero que me transfieran con alguien.' },
    { autor: 'bot', texto: 'Entendido. Te transfiero con un asesor entregándole el detalle de tu caso...' }
  ];

  // Métodos para acciones de los botones
  ajustarCargo() {
    alert('Ajustando / anulando cargo de S/ 10.00...');
  }

  explicarProrrateo() {
    alert('Explicando prorrateo al cliente...');
  }

  resolverCaso() {
    alert('Caso resuelto y cerrado. Se notificará al cliente.');
  }

  cerrarSesion() {
    this.logout.emit();
  }
}

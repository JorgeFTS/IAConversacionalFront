import { Component, Input, OnInit, AfterViewInit, Output, EventEmitter, ViewChild  } from '@angular/core'; // <-- Agrega Output y EventEmitter
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { ChatWidgetComponent } from '../chat-widget/chat-widget.component';
import { WidgetCanalesComponent } from '../widget-canales/widget-canales.component';
import { MoviApiService } from '../../services/movi-api.service';

@Component({
  selector: 'app-recibo-page',
  standalone: true,
  imports: [CommonModule, ChatWidgetComponent, WidgetCanalesComponent, NgOptimizedImage ],
  templateUrl: './recibo-page.component.html',
  styleUrl: './recibo-page.component.css'
})
export class ReciboPageComponent implements OnInit, AfterViewInit {
  @ViewChild(ChatWidgetComponent) chatWidget!: ChatWidgetComponent;
  @Output() viewChange = new EventEmitter<string>(); // <-- NUEVO: Emite eventos al padre

  // Mismo cliente real que usa Home (ver app/data/dataset_real.py en el backend). Viene
  // del código validado en el login (ver app.component.ts); el valor por defecto solo
  // aplica si el componente se usa sin login (ej. pruebas manuales).
  @Input() clienteId = 'real_mora_recurrente';

  // Transferencia desde el simulador de WhatsApp (ver app.component.ts): si viene
  // seteada al montar esta pantalla, el panel de Movi se abre solo y la llamada
  // arranca sola, como continuación de la conversación que el cliente ya tenía con
  // Bot Lucía. Se avisa al padre que ya se consumió para que no se repita en una
  // visita manual posterior a Recibo.
  @Input() transferenciaWhatsapp: { mensajeContinuidad: string } | null = null;
  @Output() transferenciaConsumida = new EventEmitter<void>();

  constructor(private api: MoviApiService) {}
  // ==========================================
  // VARIABLES PARA EL HEADER (Nuevas)
  // ==========================================

  userInitials = 'JK';           // Se puede calcular con el nombre
  menuAbierto = false;

  toggleMenu() {
    this.menuAbierto = !this.menuAbierto;
  }

  irAConfiguracion() {
    console.log('Ir a configuración');
    this.menuAbierto = false;
  }

  cerrarSesion() {
    this.menuAbierto = false;
    window.location.reload(); // O emitir logout
  }

  estadoPago = '✓ Pagado';

  // Datos del usuario (después se conectarán al backend)
  userName = 'Keith';
  userPlan = 'Línea Postpago';

  // Datos de la factura
  total = 'S/ 274.80';
  vencimiento = '05 de agosto';
  // '99999999' = valor por defecto cuando el backend no trae un número de recibo real
  // (clientes sintéticos de demo, o cuentas reales sin LEGAL_INVOICE_NUMBER) - ver ngOnInit.
  codigoPago = '99999999';
  renovacion = '18 de cada mes';

  // Solo se muestran cuando el backend los trae (clientes del dataset real) - se ocultan
  // en vez de inventar un valor para los clientes sintéticos de demo (ver ngOnInit y el
  // *ngIf de cada uno en el template).
  antiguedadCliente: string | null = null;
  serviciosContratados: string | null = null;
  subtotalPeriodo: string | null = null;
  igvPeriodo: string | null = null;

  // Plan y adicionales (se reemplaza por los cargos reales del cliente si el
  // backend responde - ver ngOnInit)
  planItems = [
    { nombre: 'Plan Ilimitado Mi Movistar', descripcion: 'Pertenece a tu plan contratado del mes de Julio', monto: 'S/ 99.90' },
    { nombre: 'Financiamiento de equipo', descripcion: 'Cuota mensual activa', monto: 'S/ 174.91' },
    { nombre: 'Descuento', descripcion: '', monto: '-S/ 0.01', esDescuento: true }
  ];

  // La app real separa "Plan y Adicionales" de "Montos descontados" en dos secciones -
  // acá vienen del mismo array (planItems), filtrados por esDescuento.
  get cargosPlan() {
    return this.planItems.filter((item) => !item.esDescuento);
  }

  get montosDescontados() {
    return this.planItems.filter((item) => item.esDescuento);
  }

  ngOnInit() {
    this.api.obtenerCliente(this.clienteId)
      .then((cliente) => {
        this.userPlan = cliente.plan;
        this.userName = `Cliente ${cliente.financial_account ?? ''}`.trim();
        this.total = `S/ ${cliente.monto_actual}`;
        this.estadoPago = cliente.estado_deuda === 'SIN DEUDA' ? '✓ Pagado' : `⚠ ${cliente.estado_deuda}`;

        // numero_recibo solo viene poblado para clientes del dataset real (y puede ser
        // "No disponible" si esa cuenta no tiene LEGAL_INVOICE_NUMBER) - en cualquier otro
        // caso (clientes sintéticos de demo incluidos) se usa el código de relleno.
        this.codigoPago = (cliente.numero_recibo && cliente.numero_recibo !== 'No disponible')
          ? cliente.numero_recibo
          : '99999999';

        // Vencimiento y renovación reales - si el backend no los trae (o dice "No
        // disponible"), se quedan con el valor de ejemplo declarado arriba.
        if (cliente.fecha_vencimiento && cliente.fecha_vencimiento !== 'No disponible') {
          this.vencimiento = cliente.fecha_vencimiento;
        }
        if (cliente.dia_facturacion && cliente.dia_facturacion !== 'No disponible') {
          this.renovacion = `${cliente.dia_facturacion} de cada mes`;
        }

        // Antigüedad, servicios contratados y desglose subtotal/IGV: solo existen para
        // clientes del dataset real - se dejan en null (el template los oculta con *ngIf)
        // en vez de mostrar un dato inventado para los clientes sintéticos de demo.
        this.antiguedadCliente = (cliente.antiguedad_cliente && cliente.antiguedad_cliente !== 'No disponible')
          ? cliente.antiguedad_cliente
          : null;
        this.serviciosContratados = (cliente.servicios_contratados && cliente.servicios_contratados !== 'No disponible')
          ? cliente.servicios_contratados
          : null;
        this.subtotalPeriodo = cliente.monto_neto_periodo ?? null;
        this.igvPeriodo = cliente.igv_periodo ?? null;

        if (cliente.cargos_detalle && cliente.cargos_detalle.length > 0) {
          this.planItems = cliente.cargos_detalle.map((c) => ({
            nombre: c.concepto,
            descripcion: c.grupo,
            monto: `S/ ${c.monto}`,
            esDescuento: c.grupo.includes('DESCUENTO') || parseFloat(c.monto) < 0,
          }));
        }

        // El backend solo nos da 2 ciclos (actual y anterior), no un histórico de 6
        // meses - el gráfico muestra únicamente esos 2 períodos reales, en vez de
        // inventar 4 meses más que no existen en el dataset.
        const montoAnterior = parseFloat(cliente.monto_anterior);
        const montoActual = parseFloat(cliente.monto_actual);
        const maxMonto = Math.max(montoAnterior, montoActual);
        this.evolutivo = [
          {
            mes: this.formatearMesCorto(cliente.periodo_anterior),
            valor: `S/${cliente.monto_anterior}`,
            altura: `${Math.round((montoAnterior / maxMonto) * 90)}%`,
          },
          {
            mes: this.formatearMesCorto(cliente.periodo_actual),
            valor: `S/${cliente.monto_actual}`,
            altura: `${Math.round((montoActual / maxMonto) * 90)}%`,
          },
        ];
      })
      .catch((error) => {
        console.warn('No se pudo cargar el cliente real para Mi Recibo:', error);
      });
  }

  ngAfterViewInit() {
    if (this.transferenciaWhatsapp) {
      this.chatWidget.abrirConContinuidad(this.transferenciaWhatsapp.mensajeContinuidad);
      this.transferenciaConsumida.emit();
    }
  }

  // Datos del gráfico evolutivo - se llena con los 2 períodos reales del cliente
  // (actual y anterior) en ngOnInit; el backend no tiene más histórico que eso.
  evolutivo: { mes: string; valor: string; altura: string }[] = [];

  // "abril 2026" -> "Abr<br />2026"
  private formatearMesCorto(periodo: string): string {
    const ABREVIATURAS: Record<string, string> = {
      enero: 'Ene', febrero: 'Feb', marzo: 'Mar', abril: 'Abr',
      mayo: 'May', junio: 'Jun', julio: 'Jul', agosto: 'Ago',
      septiembre: 'Sep', octubre: 'Oct', noviembre: 'Nov', diciembre: 'Dic',
    };
    const [mes, anio] = periodo.split(' ');
    return `${ABREVIATURAS[mes] ?? mes}<br />${anio}`;
  }

  // Tabs del menú inferior
  activeTab = 'recibo';

  tabs = [
    { id: 'inicio', icon: 'bi bi-house', label: 'Inicio' },
    { id: 'recibo', icon: 'bi bi-receipt', label: 'Recibo' },
    { id: 'beneficios', icon: 'bi bi-star', label: 'Beneficios' },
    { id: 'tienda', icon: 'bi bi-cart', label: 'Tienda' },
    { id: 'soporte', icon: 'bi bi-headset', label: 'Soporte' }
  ];

  // Métodos
  cambiarMes(event: any) {
    document.querySelectorAll('.months-nav span').forEach(el => el.classList.remove('active'));
    event.target.classList.add('active');
  }

  irA(destino: string) {
    console.log('Navegando a:', destino);
    // Aquí es donde decidimos qué hacer según el destino
    if (destino === 'recibo') {
      // Ya estamos en recibo, no hacemos nada
    } else if (destino === 'inicio') {
      this.viewChange.emit('home-movil'); // <-- Le dice al padre: "Ve a home-movil"
    } else if (destino === 'beneficios') {
      // Por ahora solo mostramos un alert, pero luego enviaremos 'beneficios'
      alert('Próximamente: Página de Beneficios');
      // this.viewChange.emit('beneficios'); // <-- Cuando exista la página
    } else if (destino === 'tienda') {
      alert('Próximamente: Página de Tienda');
      // this.viewChange.emit('tienda');
    } else if (destino === 'soporte') {
      alert('Próximamente: Página de Soporte');
      // this.viewChange.emit('soporte');
    }
  }

  abrirReciboDigital() {
    alert('Redirigiendo a Recibo Digital...');
  }

  descargarPDF() {
    alert('Descargando archivo PDF...');
  }

  logout() {
    window.location.reload();
  }
  // ==========================================
  // ABRIR MOVI DESDE LA TARJETA DE DUDAS
  // ==========================================
  abrirMoviDesdeRecibo() {
    if (this.chatWidget) {
      this.chatWidget.abrir(); // Abre la burbuja de Movi
    }
  }

  // Mismo patrón que home-movil.component.ts: el botón flotante ahora es
  // widget-canales (Movi + WhatsApp), no la burbuja propia de chat-widget
  // (ver [mostrarBoton]="false" en el template) - así el botón se comporta
  // igual en las dos pantallas.
  cerrarMoviDesdeRecibo() {
    this.chatWidget?.cerrar();
  }

  abrirWhatsAppDesdeRecibo() {
    this.viewChange.emit('whatsapp');
  }
}

import { Component, Input, OnInit, Output, EventEmitter, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetCanalesComponent } from '../widget-canales/widget-canales.component'; // <-- Importar
import { ChatWidgetComponent } from '../chat-widget/chat-widget.component';
import { MoviApiService } from '../../services/movi-api.service';

@Component({
  selector: 'app-home-movil',
  standalone: true,
  imports: [CommonModule, WidgetCanalesComponent, ChatWidgetComponent],
  templateUrl: './home-movil.component.html',
  styleUrl: './home-movil.component.css'
})
export class HomeMovilComponent implements OnInit {
  @Output() viewChange = new EventEmitter<string>();
  @Output() logout = new EventEmitter<void>();
  @ViewChild(ChatWidgetComponent) chatWidget?: ChatWidgetComponent;

  // Cliente real que alimenta esta pantalla (mismo dataset que usa Movi en la llamada).
  // Viene del código validado en el login (ver app.component.ts); el valor por defecto
  // solo aplica si el componente se usa sin login (ej. pruebas manuales).
  @Input() clienteId = 'real_mora_recurrente';

  constructor(private api: MoviApiService) {}

  // Datos del recibo real, mostrados en la tarjeta "Mi Recibo". El dataset real no
  // trae consumo de datos (GB), así que esas tarjetas siguen con valores de ejemplo.
  montoActual: string | null = null;
  periodoActual: string | null = null;
  estadoDeuda: string | null = null;

  ngOnInit() {
    this.cargarCliente();
  }

  // Separado de ngOnInit para que el botón de refresh del header móvil (como el de la
  // app real) pueda reusar la misma carga sin duplicar la lógica.
  cargarCliente() {
    this.api.obtenerCliente(this.clienteId)
      .then((cliente) => {
        this.userPlan = cliente.plan;
        this.currentPlan = cliente.plan;
        this.userName = `Cliente ${cliente.financial_account ?? ''}`.trim();
        this.userInitials = 'CL';
        this.montoActual = cliente.monto_actual;
        this.periodoActual = cliente.periodo_actual;
        this.estadoDeuda = cliente.estado_deuda ?? null;
      })
      .catch((error) => {
        // Si el backend no responde, la pantalla se queda con los valores de ejemplo
        // que ya tenía - no rompemos la demo por esto.
        console.warn('No se pudo cargar el cliente real para Home:', error);
      });
  }

  // ==========================================
  // DATOS DEL USUARIO
  // ==========================================
  userName = 'jorge keith';
  userInitials = 'JK';
  userPlan = 'Línea Prepago';
  userPhone = '999999999';

  // '912345678' -> '912 345 678' (como se muestra el número en la app real)
  get userPhoneFormateado(): string {
    return this.userPhone.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
  }

  // ==========================================
  // DATOS DE SUSCRIPCIÓN
  // ==========================================
  subscriptionType = 'Movistar Gold';
  subscriptionBenefits = 'Ver beneficios';

  // ==========================================
  // TIPO DE SERVICIO
  // ==========================================
  serviceType = 'Postpago';

  // ==========================================
  // DATOS DE CONSUMO
  // ==========================================
  dataFree = {
    remaining: '74.4 GB',
    total: '200 GB'
  };

  dataMovistar = {
    remaining: '0 MB',
    total: '30 GB',
    daysLeft: '18 días'
  };

  // ==========================================
  // PLAN ACTUAL
  // ==========================================
  currentPlan = 'Postpago Máximo';
  planDescription = 'Mejora tu plan con más internet';

  // ==========================================
  // OPCIONES DEL MENÚ PRINCIPAL
  // ==========================================
  mainOptions = [
    { icon: 'bi bi-globe', label: 'Mejorar mi plan' },
    { icon: 'bi bi-phone', label: 'Renovar mi equipo' }
  ];

  // ==========================================
  // NOTIFICACIONES
  // ==========================================
  notifications = [
    {
      icon: '✓',
      title: 'RENUEVA tu CELU en estas Fiestas Patrias',
      description: 'Obtén tu nuevo celu hasta con 50% dcto. ¡Lo quieres HOY lo tienes HOY con ENVÍO GRATIS!'
    }
  ];

  // ==========================================
  // TABS DEL MENÚ INFERIOR
  // ==========================================
  activeTab = 'inicio';

  tabs = [
    { id: 'inicio', icon: 'bi bi-house', label: 'Inicio' },
    { id: 'recibo', icon: 'bi bi-receipt', label: 'Recibo' },
    { id: 'beneficios', icon: 'bi bi-star', label: 'Beneficios' },
    { id: 'tienda', icon: 'bi bi-cart', label: 'Tienda' },
    { id: 'soporte', icon: 'bi bi-gear', label: 'Soporte' }
  ];

  // ==========================================
  // MÉTODOS
  // ==========================================

  // Cambiar pestaña (Menú inferior)
  //selectTab(tabId: string) {
   // this.activeTab = tabId;
   // if (tabId === 'recibo') {
   //   this.viewChange.emit('login-recibo');
  //  }
 // }

  // PARA CERRAR SESIÓN
  cerrarSesion() {
    this.menuAbierto = false; // Cierra el menú
    this.logout.emit();
  }


  // Cambiar servicio (Postpago/Prepago)
  changeService(event: any) {
    this.serviceType = event.target.value;
  }

  // Ver plan completo
  viewFullPlan() {
    console.log('Ver plan completo');
  }

  // Mejorar plan
  improvePlan() {
    console.log('Mejorar plan');
  }

  // Renovar equipo
  renewEquipment() {
    console.log('Renovar equipo');
  }

  // Ver beneficios
  verBeneficios() {
    console.log('Ver beneficios');
  }

  // Obtener promoción
  obtenerPromo() {
    console.log('Obtener promoción');
  }

  // Botón de refresh del header móvil (⟳), como el de la app real
  actualizar() {
    this.cargarCliente();
  }

  // Navegación general
  irA(destino: string) {
    console.log('Navegando a:', destino);
    if (destino === 'recibo') {
      this.viewChange.emit('login-recibo');
    }
  }
  abrirMovi() {
    // Abre el widget del bot directamente en la página actual
    this.chatWidget?.abrir();
  }

  cerrarMovi() {
    this.chatWidget?.cerrar();
  }
  abrirWhatsApp() {
    this.viewChange.emit('whatsapp');
  }

  // ==========================================
  // CONTROL DEL MENÚ DESPLEGABLE
  // ==========================================
  menuAbierto = false;

  toggleMenu() {
    this.menuAbierto = !this.menuAbierto;
  }

  irAConfiguracion() {
    console.log('Ir a configuración');
    this.menuAbierto = false; // Cierra el menú
  }
}

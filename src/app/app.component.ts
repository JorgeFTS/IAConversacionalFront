import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LoginPageComponent } from './features/login-page/login-page.component';
import { ReciboPageComponent } from './features/recibo-page/recibo-page.component';
import { HomeMovilComponent } from './features/home-movil/home-movil.component';
import { WhatsAppSimulatorComponent } from './features/whatsapp-simulator/whatsapp-simulator.component'; // <-- NUEVO
import { AsesorPageComponent } from './features/asesor-page/asesor-page.component'; // <-- NUEVO
import { AdminPageComponent } from './features/admin-page/admin-page.component'; // <-- NUEVO

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, LoginPageComponent, ReciboPageComponent, HomeMovilComponent, WhatsAppSimulatorComponent, AsesorPageComponent,AdminPageComponent], // <-- AGREGA AQUÍ
  template: `
    <app-login-page
      *ngIf="!isLoggedIn"
      (loginSuccess)="onLoginSuccess($event)">
    </app-login-page>

    <app-home-movil
      *ngIf="isLoggedIn && activeView === 'home-movil'"
      [clienteId]="clienteId"
      (viewChange)="handleViewChange($event)"
      (logout)="handleLogout()">
    </app-home-movil>

    <app-recibo-page
      *ngIf="isLoggedIn && activeView === 'recibo-page'"
      [clienteId]="clienteId"
      [transferenciaWhatsapp]="transferenciaWhatsapp"
      (transferenciaConsumida)="transferenciaWhatsapp = null"
      (viewChange)="handleViewChange($event)">
    </app-recibo-page>

    <app-whatsapp-simulator
      *ngIf="isLoggedIn && activeView === 'whatsapp'"
      (closeWhatsApp)="handleViewChange('home-movil')"
      (irAMovi)="handleTransferenciaWhatsApp($event)">
    </app-whatsapp-simulator>
    <app-asesor-page
      *ngIf="isLoggedIn && activeView === 'asesor-page'"
      (logout)="handleLogout()">
    </app-asesor-page>
    <app-admin-page
      *ngIf="isLoggedIn && activeView === 'admin-page'"
      (logout)="handleLogout()">
    </app-admin-page>
  `
})
export class AppComponent {
  private REQUIERE_SEGUNDO_LOGIN = false;

  isLoggedIn = false;  //puerta del login , false (requiere idcliente) true entras fino p mi kiongkong
  activeView: 'home-movil' | 'recibo-page' | 'whatsapp' | 'asesor-page'| 'admin-page' = 'home-movil';
  private pendingView: 'home-movil' | 'recibo-page' | 'whatsapp' | 'asesor-page'| 'admin-page' |null = null;

  // Código de cliente validado en el login (ver login-page.component.ts), usado por
  // home-movil y recibo-page para pedir los datos reales de ESTA cuenta al backend.
  clienteId = 'real_mora_recurrente';

  // Payload de la transferencia WhatsApp -> Movi (ver whatsapp-simulator y
  // recibo-page). Se limpia a null en cuanto recibo-page la consume, para que una
  // navegación manual posterior a Recibo no dispare de nuevo el auto-open/autostart.
  transferenciaWhatsapp: { mensajeContinuidad: string } | null = null;

  onLoginSuccess(data: any) {
    this.isLoggedIn = true;
    if (data.rol === 'cliente') {
      this.activeView = 'home-movil';
      this.clienteId = data.codigo;
    } else if (data.rol === 'asesor') {
      this.activeView = 'asesor-page';
    } else if (data.rol === 'administrador') {
      this.activeView = 'admin-page';
    }
  }

  handleViewChange(view: string) {
    if (view === 'login-recibo') {
      if (this.REQUIERE_SEGUNDO_LOGIN) {
        this.pendingView = 'recibo-page';
        this.isLoggedIn = false;
      } else {
        this.activeView = 'recibo-page';
      }
    } else if (view === 'home-movil') {
      this.activeView = 'home-movil';
    } else if (view === 'whatsapp') {
      this.activeView = 'whatsapp';
    } else if (view === 'asesor-page') {
      this.activeView = 'asesor-page';
    } else if (view === 'admin-page') {
      this.activeView = 'admin-page';
    } else if (view === 'beneficios' || view === 'tienda' || view === 'soporte') {
      alert('Próximamente: Página de ' + view.charAt(0).toUpperCase() + view.slice(1));
    }
  }

  // El bot de WhatsApp ya identificó al cliente y triageó la consulta como
  // facturación - saltamos directo a Recibo-Page (no a Home) y le pasamos el
  // contexto para que el panel de Movi se abra y la llamada arranque solas.
  handleTransferenciaWhatsApp(data: { idCliente: string }) {
    this.transferenciaWhatsapp = {
      mensajeContinuidad: 'Vengo de WhatsApp, te escribí sobre mi recibo y me pidieron continuar acá.',
    };
    this.activeView = 'recibo-page';
  }

  irARecibo() {
    if (this.REQUIERE_SEGUNDO_LOGIN) {
      this.pendingView = 'recibo-page';
      this.isLoggedIn = false;
    } else {
      this.activeView = 'recibo-page';
    }
  }

  handleLogout() {
    this.isLoggedIn = false;
  }
}

import { Routes } from '@angular/router';
import { WhatsAppSimulatorComponent } from './features/whatsapp-simulator/whatsapp-simulator.component';
import { AsesorPageComponent } from './features/asesor-page/asesor-page.component';
import { AdminPageComponent } from './features/admin-page/admin-page.component';

export const routes: Routes = [
  { path: 'whatsapp-simulator', component: WhatsAppSimulatorComponent },
  { path: 'asesor-page', component: AsesorPageComponent },
  { path: 'admin-page', component: AdminPageComponent }
];

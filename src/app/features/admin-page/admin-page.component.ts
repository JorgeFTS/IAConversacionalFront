import { Component, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-admin-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-page.component.html',
  styleUrl: './admin-page.component.css'
})
export class AdminPageComponent {
  @Output() logout = new EventEmitter<void>();

  // Métricas del dashboard
  metrics = {
    asesoresActivos: 18,
    totalAtenciones: 1240,
    tiempoRespuesta: '4m 12s',
    csat: '4.8 / 5.0'
  };

  // Datos de asesores (simulados)
  asesores = [
    { nombre: 'Carlos Rodríguez', email: 'carlos.r@empresa.com', estado: 'online', casos: 5, resueltos: 14, calificacion: 4.9, iniciales: 'CR' },
    { nombre: 'María Gómez', email: 'maria.g@empresa.com', estado: 'pausa', casos: 2, resueltos: 18, calificacion: 4.7, iniciales: 'MG' },
    { nombre: 'Jorge López', email: 'jorge.l@empresa.com', estado: 'offline', casos: 0, resueltos: 9, calificacion: 4.5, iniciales: 'JL' }
  ];

  cerrarSesion() {
    this.logout.emit();
  }

  // Método para acciones de cada asesor
  verDetalles(asesor: any) {
    alert(`Ver detalles de ${asesor.nombre}`);
  }

  nuevoAsesor() {
    alert('Abrir formulario para nuevo asesor');
  }
}

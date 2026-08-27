import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MoviApiService } from '../../services/movi-api.service';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login-page.component.html',
  styleUrl: './login-page.component.css'
})



export class LoginPageComponent {
  @Output() loginSuccess = new EventEmitter<any>();

  // ==========================================
  // ESTADO DEL LOGIN
  // ==========================================
  mostrarLogin: boolean = false; // Muestra el formulario de login
  codigoCliente: string = '';
  rolSeleccionado: string = 'cliente'; // valor por defecto
  // Detecta si es escritorio o movil
  isMobile: boolean = false;

  // Variables de los inputs
  codigoAcceso: string = '';     // Para cliente y asesor
  adminUser: string = '';        // Para administrador
  adminPass: string = '';        // Para administrador

  // Estado de la validación del código de cliente contra el backend
  validando: boolean = false;
  errorLogin: string = '';

  constructor(private api: MoviApiService) {
    this.isMobile = window.innerWidth < 768;
  }
  // ==========================================
  // LISTA DE ROLES (Dinámica según dispositivo)
  // ==========================================
  getRoles() {
    if (this.isMobile) {
      // En móvil: solo Cliente
      return [
        { id: 'cliente', icono: 'bi bi-person', titulo: 'Cliente', descripcion: 'Ver tu recibo y servicios' }
      ];
    } else {
      // En escritorio: solo Asesor y Administrador
      return [
        { id: 'asesor', icono: 'bi bi-headset', titulo: 'Asesor', descripcion: '' },
        { id: 'administrador', icono: 'bi bi-gear', titulo: 'Administrador', descripcion: '' }
      ];
    }
  }

  // ==========================================
  // MÉTODOS
  // ==========================================
  seleccionarRol(rol: string) {
    this.rolSeleccionado = rol;
    // Limpiar los inputs al cambiar de rol
    this.codigoAcceso = '';
    this.adminUser = '';
    this.adminPass = '';
    this.errorLogin = '';
  }

  // Acción del botón "Registrarme"
  registrar() {
    alert('📝 Próximamente: Registro de nuevos usuarios.');
  }

  // Acción del botón "Iniciar sesión"
  iniciarSesion() {
    this.mostrarLogin = true;
  }

  async handleLogin(event: Event) {
    event.preventDefault();
    this.errorLogin = '';

    if (this.rolSeleccionado === 'cliente') {
      if (!this.codigoAcceso || this.codigoAcceso.length < 4) {
        this.errorLogin = 'Ingresa un código de cliente válido (mínimo 4 caracteres).';
        return;
      }
      // Se valida contra el backend real: el código debe resolver a una cuenta
      // real (FINANCIAL_ACCOUNT) o a un preset/cliente demo conocido.
      this.validando = true;
      try {
        await this.api.obtenerCliente(this.codigoAcceso);
        this.loginSuccess.emit({ rol: this.rolSeleccionado, codigo: this.codigoAcceso });
      } catch {
        this.errorLogin = 'No encontramos una cuenta con ese código. Verifica e intenta de nuevo.';
      } finally {
        this.validando = false;
      }
    }
    else if (this.rolSeleccionado === 'asesor') {
      if (!this.codigoAcceso || this.codigoAcceso.length < 4) {
        this.errorLogin = 'Ingresa un código de asesor válido (mínimo 4 caracteres).';
        return;
      }
      this.loginSuccess.emit({ rol: this.rolSeleccionado, codigo: this.codigoAcceso });
    }
    else if (this.rolSeleccionado === 'administrador') {
      if (this.adminUser !== 'admin' || this.adminPass !== 'admin') {
        this.errorLogin = 'Credenciales de administrador incorrectas. Usa: admin / admin';
        return;
      }
      this.loginSuccess.emit({ rol: this.rolSeleccionado, user: this.adminUser });
    }
  }


  volver() {
    this.mostrarLogin = false;
  }
}

## Estructura del Proyecto ( solo lo importante)

```
src/app/features/
├── chat-widget/
│   ├── chat-widget.component.css
│   ├── chat-widget.component.html
│   └── chat-widget.component.ts
├── home-movil/                     ← EMPEZAMOS AQUÍ
│   ├── home-movil.component.css
│   ├── home-movil.component.html
│   └── home-movil.component.ts
├── home-page/
│   ├── home-page.component.css
│   ├── home-page.component.html
│   └── home-page.component.ts
├── login-page/
│   ├── login-page.component.css
│   ├── login-page.component.html
│   └── login-page.component.ts
├── voice-call/
│   ├── voice-call.component.css
│   ├── voice-call.component.html
│   └── voice-call.component.ts
└── widget-canales/                 ← DESPUÉS
    ├── widget-canales.component.css
    ├── widget-canales.component.html
    └── widget-canales.component.ts
```

### **Flujo de la aplicacion**


```
┌─────────────────────────────────────────────────────────────┐
│                     INICIO (app.component)                  │
│                   isLoggedIn = true                         │
└──────────────────────────┬──────────────────────────────────┘
                           │
                ┌──────────┴──────────┐
                │                     │
         isLoggedIn = false    isLoggedIn = true
                │                     │
           ▼                          ▼
      LOGIN-PAGE              HOME-MOVIL (Principal)
       (Mostrar)          ┌────────┬─────────┬──────────┐
                          │        │         │          │
                      Click    Click   Click   Click    
                      Recibo   Widget  Tab 2   Tab 3
                          │        │         │
                          ▼        ▼         ▼
                       (Emite viewChange)
                          │
                  ┌────────┴───────┐
                  │                │
            viewChange='login'  Widget Menú
                  │
                  ▼
             APP.COMPONENT
           isLoggedIn = false
                  │
                  ▼
             LOGIN-PAGE
```

---
export class AppComponent {
isLoggedIn = false;
activeView: 'home-movil' | 'home-page' = 'home-movil';
app component ts

false esta para que se loguee primero
true entra directo a home-movil (principal)

---
📁 app.component.ts (El cerebro de la navegación)
Función principal: Controla el estado global de la aplicación: si el usuario está logueado (isLoggedIn) y qué pantalla debe mostrar (activeView).

Responsabilidades completas:

Decide qué pantalla renderizar: Muestra <app-login-page>, <app-home-movil> o <app-home-page> según el estado.

Maneja el flujo de autenticación: Escucha el evento loginSuccess de login-page y cambia el estado.

Maneja el flujo de navegación: Escucha eventos de home-movil (ej. goToRecibo) y cambia a home-page.

Controla el logout: Escucha logout de home-movil y cierra sesión.

Actúa como "router manual": Como no usas Router para todo, app.component es quien decide qué componente se muestra en cada momento.

En resumen: Es el orquestador de pantallas. No tiene lógica de negocio, solo decide qué se ve.

📁 login-page.component.ts (La puerta de entrada)
Función principal: Autenticar al usuario y enviar sus datos al app.component.

Responsabilidades completas:

Muestra el formulario de login: Campos para número de teléfono o DNI.

Valida los campos: Verifica que no estén vacíos o que tengan el formato correcto.

Llama al backend para autenticar: Usa MoviApiService.login() para validar las credenciales.

Maneja errores: Muestra mensajes como "Número no registrado" si falla la autenticación.

Emite evento al padre: Si el login es exitoso, emite loginSuccess con los datos del usuario para que app.component lo reciba y cambie la pantalla.

Muestra estado de carga: Deshabilita el botón y muestra "Verificando..." mientras espera la respuesta.

En resumen: Es el guardia de la puerta. Solo deja pasar a usuarios autenticados.

📁 home-movil.component.ts (La pantalla principal)
Función principal: Mostrar la pantalla de inicio del usuario autenticado.

Responsabilidades completas:

Muestra la información del usuario: Nombre, teléfono, plan, consumos (datos estáticos o desde el backend).

Muestra promociones y notificaciones: Como el banner de "30GB GRATIS" y el aviso de renovación.

Contiene el widget-canales: El botón flotante que abre el panel de canales de atención.

Escucha eventos del widget: Cuando el usuario hace clic en "Mi Recibo", emite goToRecibo para que app.component cambie a home-page.

Maneja logout: Emite logout al app.component para cerrar sesión.

Controla la navegación del menú inferior: Cambia entre pestañas (Inicio, Recibo, Beneficios, Tienda, Soporte).

En resumen: Es el centro de comando del usuario. Desde aquí se accede a todo lo demás.

📁 home-page.component.ts (El dashboard del recibo)
Función principal: Mostrar el detalle de la factura y el asistente Movi.

Responsabilidades completas:

Muestra el resumen de la factura: Total, vencimiento, código de pago, renovación.

Muestra el detalle de los cargos: Plan base, financiamiento, descuentos.

Muestra el gráfico evolutivo: Barras comparando los últimos meses.

Contiene el componente de Movi: El chat o la llamada.

Permite cambiar el mes: Los meses (Febrero, Marzo, etc.) cambian la vista.

Se conecta al backend: Usa MoviApiService para obtener los datos reales de la factura (cuando esté implementado).

En resumen: Es el visor de recibos y asistente.

📁 voice-call.component.ts (El cerebro del asistente de voz)
Función principal: Gestionar la interacción por voz con Movi.

Responsabilidades completas:

Usa VAD (Voice Activity Detection): Detecta cuándo el usuario empieza y termina de hablar.

Graba audio: Captura el audio del micrófono y lo convierte a WAV.

Envía audio al backend: Llama a MoviApiService.enviarTurno() con el audio grabado.

Recibe respuestas del backend: Reproduce el audio de respuesta y muestra la transcripción en pantalla.

Maneja interrupciones (barge-in): Si el usuario habla mientras Movi está respondiendo, interrumpe y procesa la nueva pregunta.

Permite texto alternativo: El usuario puede escribir en lugar de hablar usando el campo de texto.

Controla el estado de la llamada: Muestra indicadores visuales (orbe, etiquetas de estado) según el estado actual.

En resumen: Es el asistente de voz completo.

📁 chat-widget.component.ts (La burbuja flotante de chat)
Función principal: Mostrar una burbuja flotante que abre el chat de Movi.

Responsabilidades completas:

Muestra la burbuja flotante: Un círculo con el ícono de Movi.

Abre/cierra el chat: Al hacer clic, muestra el panel del chat.

Permite elegir modo: El usuario puede elegir entre "Chat" o "Llamada".

Contiene el voice-call: Cuando el usuario elige "Llamada", muestra el componente de voz.

Maneja el chat de texto: Si el usuario elige "Chat", muestra un campo de texto para escribir preguntas.

En resumen: Es el acceso rápido al asistente.

📁 widget-canales.component.ts (El selector de canales)
Función principal: Mostrar un panel con opciones de atención al cliente.

Responsabilidades completas:

Muestra el botón flotante: Un círculo con un ícono de chat.

Abre/cierra el panel: Al hacer clic, muestra un panel con opciones.

Opciones del panel: "Mi Recibo", "WhatsApp", "Llamar al 104", "Cita Presencial".

Redirige al recibo: Cuando el usuario hace clic en "Mi Recibo", emite openRecibo para que home-movil lo maneje.

Abre enlaces externos: Para WhatsApp, abre una nueva pestaña con el número de Movistar.

Simula acciones: Para "104" y "Cita Presencial", muestra alertas de simulación.

En resumen: Es el menú de acceso rápido a canales.

📁 movi-api.service.ts (El puente al backend)
Función principal: Centralizar todas las llamadas HTTP al backend FastAPI.

Responsabilidades completas:

Define la URL base: http://localhost:8000.

Métodos de autenticación: login(telefono) para validar al usuario.

Métodos de Movi: iniciarLlamada(), enviarTurno(), enviarTurnoTexto(), finalizarSesion().

Métodos de usuario: obtenerCliente(dni) para obtener datos del cliente.

Maneja las respuestas: Convierte las respuestas del backend en objetos que el frontend pueda usar.

En resumen: Es el traductor entre el frontend y el backend.

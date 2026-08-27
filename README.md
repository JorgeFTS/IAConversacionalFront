# Movi Frontend (Angular)

Pantalla de "llamada" simulada con Movi: graba tu voz, la manda al backend
(Whisper + Claude + ElevenLabs) y reproduce la respuesta como si fuera una
llamada telefónica real.

## Instalación

```bash
cd movi-frontend
npm install
npm start
```

Se abre en `http://localhost:4200`.

> Importante: necesitas el backend (`movi-voice-backend`) corriendo en paralelo
> en `http://localhost:8000`, o los botones no van a funcionar. Si tu backend
> corre en otra URL, cambia `BASE_URL` en
> `src/app/services/movi-api.service.ts`.

## Cómo funciona la pantalla

- **Pantalla inicial:** botón "Llamar a Movi".
- Al llamar, se conecta al backend, reproduce el saludo inicial, y automáticamente
  empieza a escuchar (pide permiso de micrófono la primera vez).
- **Mantené presionado el botón "Mantén presionado para hablar"** mientras hablás,
  soltalo cuando termines tu pregunta - se envía automáticamente.
- Verás los subtítulos de la conversación (tipo closed captions) en tiempo real.
- El orbe central cambia de color/animación según el estado:
  - Azul pulsante = escuchando
  - Ámbar girando = pensando (procesando en el backend)
  - Verde respirando = Movi hablando

## Notas para el demo/video pitch

- Funciona mejor en Chrome/Edge (mejor soporte de `MediaRecorder`).
- Necesitás HTTPS o `localhost` para que el navegador permita usar el micrófono
  (en `localhost` funciona sin problema para la demo).
- Si vas a grabar el pitch en el celular, podés acceder desde el navegador del
  celular a la IP local de tu PC (ej. `http://192.168.1.X:4200`) siempre que
  estén en la misma red WiFi, y ajustar el `BASE_URL` del backend de la misma forma.

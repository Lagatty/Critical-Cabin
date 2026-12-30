# DESIGN.md — Proyecto: "Scrap & Escape" (Working Title)
> **Propósito de este documento:** Especificación técnica y de diseño optimizada para ser consumida por agentes de IA (Antigravity) para la generación de arquitectura, scripts en C# y configuración en Unity para Meta Quest (Standalone).

---

## 1. Visión General y Restricciones Técnicas
* **Concepto:** Juego de extracción cooperativa/solitaria en primera persona con físicas táctiles (estilo *Lethal Company* + *I Expect You To Die*), ambientado en estaciones espaciales abandonadas y chatarra orbital.
* **Plataforma Objetivo:** Meta Quest 2, Quest 3 y Quest 3S (Standalone Android).
* **Motor:** Unity 6 (LTS) o Unity 2022.3 LTS.
* **Render Pipeline:** Universal Render Pipeline (URP) — **Configuración Mobile**.
* **Objetivo de Rendimiento (Innegociable):**
  * 72 Hz / 90 Hz constantes.
  * Draw Calls < 150 por ojo (usar Static/Dynamic Batching y SRP Batcher).
  * Iluminación: Baked Lightmaps + 1 única Directional Light en tiempo real (o solo Light Probes).
  * Texturas: ASTC compression, Texture Atlases para el entorno.

---

## 2. Arquitectura de Carpetas y Código (Unity)
El agente debe seguir estrictamente esta estructura en `Assets/_Project/`:
```text
Assets/_Project/
├── Art/ (Models, Materials, Textures, Animations)
├── Audio/ (SFX, Music, Mixers)
├── Prefabs/ (Items, Enemies, Player, Environment)
├── Scenes/ (Boot, Hub_Ship, Sector_Procedural)
└── Scripts/
    ├── Core/ (GameManager, EventBus, SaveSystem, Pooling)
    ├── Player/ (XRPlayerRig, HandPhysics, InventoryBelt)
    ├── Gameplay/ (GrabbableItem, ToolController, ExtractionZone)
    ├── AI/ (EnemyStateMachine, SoundListener)
    ├── Procedural/ (RoomGenerator, LootSpawner)
    └── UI/ (DiegeticHUD, WristWatchUI)
```

---

## 3. Sistemas Exactos a Implementar

### 3.1. Sistema de Interacción Física (XR Interaction)
* **Dependencias:** `XR Interaction Toolkit` (XRI 3.x) + `Meta XR All-in-One SDK`.
* **Requerimientos:**
  * **Physics Hands:** Las manos del jugador deben tener colisionadores y seguir al controlador mediante fuerzas/PID o `ConfigurableJoint` para evitar atravesar paredes (no teletransportar objetos pesados).
  * **Peso Dinámico:** Implementar un componente `GrabbableItem.cs` que herede o se comunique con `XRGrabInteractable`. Los objetos pesados deben reducir la velocidad de movimiento del jugador o requerir dos manos (`XRGrabInteractable` con `Select Mode: Multiple`).
  * **Feedback:** Haptics (`SendHapticImpulse`) al chocar objetos contra superficies, proporcional a la velocidad del impacto.

### 3.2. Sistema de Mochila y Cinturón Diegético (Inventory)
* **Cinturón:** 3 sockets (`XRSocketInteractor`) anclados a la cadera del jugador (rotación suavizada respecto al HMD en el eje Y).
  * Slot Izquierdo: Herramienta (ej. Linterna o Cortador).
  * Slot Derecho: Herramienta secundaria / Escáner.
  * Slot Trasero: Contenedor de chatarra pequeña.
* **Cero UI Flotante:** La vida, batería y peso total se muestran en un reloj en la muñeca izquierda (`WristWatchUI.cs`) mediante un Canvas World Space de muy baja resolución y barras simples.

### 3.3. Generación Procedural Ligera (Room Spawner)
* **Lógica:** Para maximizar la rejugabilidad con bajo costo de arte, usar un generador basado en **módulos pre-diseñados (Prefabs)**.
* **Script `RoomGenerator.cs`:**
  1. Instancia la sala de inicio (`Airlock_Room`).
  2. Lee los puntos de anclaje (`DoorSocket`) de la sala.
  3. Selecciona aleatoriamente un módulo compatible de una lista y verifica con `Physics.OverlapBox` que no colisione con otra sala.
  4. Al alcanzar `maxRooms` (ej. 8 a 12 salas), sella los sockets sobrantes con prefabs de `DeadEnd_Wall`.
  5. Ejecuta un `NavMeshSurface.BuildNavMesh()` en runtime (si se usa IA de persecución).

### 3.4. IA Reactiva al Sonido (Enemy AI)
* **Diseño:** En lugar de animaciones complejas, usar un enemigo basado en sensores auditivos (ideal para generar clips virales de sustos en VR).
* **Script `SoundListener.cs`:** Cualquier objeto que caiga o herramienta que se use emite un evento en un `EventBus` estático: `OnNoiseEmitted(Vector3 position, float intensity)`.
* **Máquina de Estados (`EnemyStateMachine.cs`):**
  * `Patrol`: Se mueve entre waypoints del `NavMesh`.
  * `Investigate`: Si recibe un `OnNoiseEmitted` dentro de su radio, va hacia esa posición.
  * `Chase`: Si ve al jugador en su cono de visión (Raycast) o lo escucha muy cerca, lo persigue.
  * `Stunned`: Si el jugador le arroja un objeto pesado o usa un flash.

### 3.5. Bucle de Juego (Core Loop) y Economía
1. **Hub (Nave Base):** El jugador acepta una cuota de chatarra a entregar en 3 días (ciclos).
2. **Expedición:** Se genera un sector. El jugador entra, recolecta objetos con valor monetario (`ItemValue`), evita/distrae al enemigo y regresa a la esclusa antes de que se acabe el oxígeno/tiempo.
3. **Extracción y Venta:** Al depositar los objetos en la cinta transportadora de la nave, se suma el dinero y se desbloquean mejoras (mejor linterna, mayor capacidad de batería, botiquines).

---

## 4. Directrices de Programación para Antigravity
1. **Desacoplamiento:** Usar `ScriptableObjects` para definir datos de ítems (`ItemDataSO`: nombre, peso, valor, prefabs) y configuración de niveles.
2. **Performance en C#:**
   * Prohibido usar `FindObjectOfType`, `GameObject.Find` o `GetComponent` dentro de `Update()`.
   * Cachear todas las referencias en `Awake()` o `Start()`.
   * Evitar alocaciones de memoria (GC spikes) en el bucle principal; usar `Object Pooling` para partículas, impactos y proyectiles.
3. **Compatibilidad:** Todo script de red (si se añade Co-op en la Fase 2 con *Photon Fusion* o *Netcode for GameObjects*) debe estar preparado para separar la lógica del cliente local del propietario de red.
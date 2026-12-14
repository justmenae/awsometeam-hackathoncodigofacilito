# Auditor de Coordinación y Calidad — AWSome Team

**Reto:** Reto 5 — Productividad Laboral  
**Integrantes:** Danae y Julio  
**Demo en vivo:** [https://awsometeam-hackathoncodigofacilito.amplify.app/](https://awsometeam-hackathoncodigofacilito.amplify.app/)

**Auditor de Coordinación y Calidad (AWSome Team)** es una aplicación web serverless diseñada para diagnosticar el estado real de equipos de trabajo universitarios antes de una entrega. Combina métricas calculadas en backend, lectura de rúbricas en múltiples formatos, diagnóstico con Amazon Bedrock y registro histórico en Amazon DynamoDB para detectar bloqueos en cadena, atrasos en validación y brechas frente a la rúbrica.



## Enlaces del Proyecto

* **Aplicación web desplegada (AWS Amplify):** [https://awsometeam-hackathoncodigofacilito.amplify.app/](https://awsometeam-hackathoncodigofacilito.amplify.app/)
* **Video de presentación (máx. 5 minutos):** `[ENLACE DEL VIDEO]`



## Por qué se diferencia de herramientas tradicionales

A diferencia de gestores pasivos como Trello, Notion, Asana o Jira (que dependen de que el equipo actualice manualmente tarjetas y estimaciones sin auditar criterios académicos), esta herramienta:

* **Evalúa de forma preventiva:** cruza el porcentaje de avance de cada integrante, los bloqueos activos y los días restantes para la entrega.
* **Contrasta contra la rúbrica:** permite cargar rúbricas en **JPG, PNG, DOCX o PDF** (incluyendo extracción de texto con `pdf.js` / `mammoth.js` y soporte visual en imágenes o páginas convertidas a PNG) para orientar la auditoría frente a los criterios exigidos.
* **Detecta bloqueos en cadena y dependencias:** evidencia cuándo el bloqueo de un integrante frena el avance o las pruebas de otros compañeros.
* **Entrega un plan accionable con IA:** traduce el estado del equipo y las métricas calculadas en un diagnóstico claro, acciones priorizadas y puntos de verificación antes de entregar.
* **Conserva trazabilidad:** registra cada auditoría en DynamoDB para comparar cómo evoluciona el equipo tras resolver bloqueos o actualizar avances.

---

## Arquitectura en AWS

![Diagrama de Arquitectura AWSome Team](docs/arquitectura.png)

> *Coloca la imagen exportada de tu diagrama en `docs/arquitectura.png` (o reemplaza esta línea por un bloque `mermaid` si prefieres renderizarlo directo en GitHub).*

### Flujo de funcionamiento y servicios

1. **Frontend estático en AWS Amplify:** sirve `index.html`, `styles.css`, `app.js` y `escenarios.json`, gestionando la interfaz, el selector de fecha de entrega/calendario, la lectura local de rúbricas (`JPG`, `PNG`, `DOCX`, `PDF`) y la edición en vivo de integrantes.
2. **Invocación a AWS Lambda (`POST`):** al pulsar **Analizar equipo**, `app.js` envía el `payload` JSON con el escenario, título, días restantes, rúbrica y lista de integrantes hacia la URL de función de Lambda.
3. **Cálculo determinista en Lambda (Python):** procesa los datos recibidos para calcular métricas clave (como avance promedio, cantidad de bloqueos y nivel de riesgo) sin gastar tokens de IA en aritmética básica.
4. **Diagnóstico con Amazon Bedrock:** recibe el contexto estructurado y las métricas calculadas para generar el análisis y el plan de acción.
5. **Persistencia en Amazon DynamoDB:** guarda el resultado de la auditoría en la tabla de historial (`HistorialRevisiones`) para mantener el registro de revisiones.



## Funcionalidades Implementadas

* **Selector de escenarios preconfigurados (`escenarios.json`):** carga casos de prueba (como `ESC-001`) con un clic para inspeccionar distintos niveles de avance, bloqueos y urgencia de entrega.
* **Control de días restantes y calendario interactivo:** permite ajustar los días restantes de forma numérica o seleccionando una fecha en el calendario desplegable.
* **Carga y extracción de rúbricas:** soporta archivos **JPG, PNG, DOCX y PDF**. Extrae texto de `.docx` (con `mammoth.js`) y `.pdf` (con `pdf.js`), y prepara imágenes o páginas renderizadas a PNG cuando el archivo es una imagen o un PDF con poco texto seleccionable.
* **Gestión dinámica de integrantes:** permite editar nombre, rol, porcentaje de avance (`0–100`), estado (`en_progreso`, `bloqueado`, `en_revision`, `completado`) y descripción de bloqueo de cada miembro, además de agregar nuevos integrantes con **+ Agregar integrante**
* **Visualización de métricas y plan de auditoría:** muestra métricas resumidas y el diagnóstico/plan generado por la auditoría


## Casos de uso y prueba:

1. **Escenario con bloqueos y entrega cercana (Riesgo Alto — ej. `ESC-001`):** muestra un proyecto a pocos días de la entrega con integrantes bloqueados que condicionan el avance o las pruebas del resto del equipo y criterios de rúbrica pendientes.
2. **Escenario con avance alto pero brechas en la rúbrica (Riesgo Medio):** permite validar que un avance porcentual alto no basta si faltan criterios clave o revisión de calidad frente a la rúbrica.
3. **Edición en vivo tras resolver bloqueos (Riesgo Bajo):** permite modificar en pantalla el estado de un integrante (por ejemplo, pasar de `bloqueado` a `en_progreso`, limpiar el bloqueo y subir su `%` de avance) y volver a ejecutar **Analizar equipo** para verificar el cambio en el diagnóstico y en el historial.


   
### Despliegue en AWS

* **Frontend:** alojado en **AWS Amplify** a partir del repositorio/archivos del proyecto[cite: 2, 3, 4].
* **Backend:** función **AWS Lambda** con URL de función habilitada y CORS configurado para aceptar peticiones `POST` desde el frontend, conectada a **Amazon Bedrock** y **Amazon DynamoDB** con los permisos IAM correspondientes[cite: 1, 2].

---

## Dinámica de Trabajo del Equipo

* **Integrantes:** Danae de la Cruz y Julio Mercado
* **Metodología:** desarrollo por bloques incrementales con respaldos rápidos antes de cada cambio, rotación flexible según disponibilidad de tiempo y pruebas sobre la cuenta compartida de AWS.

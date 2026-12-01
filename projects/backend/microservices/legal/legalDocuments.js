const EFFECTIVE_AT = '2026-11-27T00:00:00.000Z';
const VERSION = '1.0.0';

const CONTACT = 'falconsyncgroup@gmail.com';

const IDENTITY = [
  'FalconSync es un prototipo académico de patrimonio inteligente para Santa Ana de Coro, Estado Falcón, Venezuela.',
  'Fue desarrollado por Isaac Martínez, Ángel Delmoral, Ángel Villanueva y Luis Romero, estudiantes de Ingeniería de Sistemas de la UNEFA Falcón - Coro, bajo la dirección académica del Ing. Leonel Antonio Córdova, en el marco de una asignatura electiva técnica vinculada a Inteligencia Artificial.',
  'El responsable del proyecto y del tratamiento de los datos es el equipo FalconSync. El correo de contacto y privacidad es falconsyncgroup@gmail.com y el domicilio de referencia es Coro, Estado Falcón, Venezuela.',
  'FalconSync no es una sociedad mercantil, no tiene RIF ni fines comerciales y no constituye una oferta comercial. No ha sido adoptado oficialmente por la UNEFA ni representa su posición institucional. Las marcas, imágenes y contenidos de terceros pertenecen a sus titulares.',
];

export const LEGAL_DOCUMENT_SEEDS = [
  {
    slug: 'aviso-legal',
    title: 'Aviso legal',
    summary:
      'Quiénes están detrás de FalconSync, qué naturaleza tiene el proyecto y cómo contactar al equipo.',
    version: VERSION,
    effectiveAt: new Date(EFFECTIVE_AT),
    sections: [
      {
        heading: '1. Identificación del proyecto',
        paragraphs: IDENTITY,
      },
      {
        heading: '2. Naturaleza académica',
        paragraphs: [
          'FalconSync se publica como demostración académica. No es un servicio oficial de turismo, de conservación del patrimonio ni de ninguna institución pública. La información sobre lugares, rutas, horarios, accesibilidad y estado de conservación puede estar incompleta, desactualizada o pendiente de revisión experta.',
          'Nada de lo publicado constituye asesoría legal, histórica, turística, de seguridad o de cualquier otra profesión. Antes de visitar un lugar o tomar una decisión basada en la aplicación, confirma la información con una fuente oficial o con el responsable del sitio.',
        ],
      },
      {
        heading: '3. Ausencia de RIF y de datos fiscales',
        paragraphs: [
          'El proyecto no realiza actividades comerciales ni emite facturas. Por esa razón no publica RIF, razón social ni domicilio fiscal. El equipo no solicita RIF, cédula, domicilio, fecha de nacimiento ni datos fiscales a las personas usuarias.',
        ],
      },
      {
        heading: '4. Propiedad intelectual',
        paragraphs: [
          'El nombre FalconSync, el logotipo, la interfaz y el personaje Chivito identifican el proyecto. Su protección se tramita por las vías disponibles en Venezuela. Mientras una marca no esté concedida, no se presenta como marca registrada.',
          'Chivito fue concebido con asistencia de herramientas de inteligencia artificial y se encuentra en proceso de finalización y revisión de originalidad. El equipo no atribuye a la herramienta de inteligencia artificial la autoría humana del personaje ni afirma que la versión preliminar esté registrada.',
          'Las fotografías, mapas, textos y demás materiales de terceros conservan sus licencias y créditos. OpenStreetMap se utiliza bajo su licencia y política de atribución.',
        ],
      },
      {
        heading: '5. Enlaces y servicios de terceros',
        paragraphs: [
          'La aplicación puede enlazar a sitios de terceros, incluidos proveedores de mapas y servicios de mensajería. FalconSync no controla esos sitios ni responde por sus contenidos, disponibilidad o políticas. Al abrirlos, se aplican sus propios términos.',
        ],
      },
      {
        heading: '6. Limitación de responsabilidad',
        paragraphs: [
          'El prototipo se ofrece “tal como está” y “según disponibilidad”. En la medida permitida por la ley venezolana, el equipo no responde por daños indirectos, pérdida de datos, interrupciones, inexactitudes del contenido o decisiones tomadas a partir de la aplicación. Esta limitación no excluye derechos que la ley reconozca de forma imperativa.',
        ],
      },
      {
        heading: '7. Contacto',
        paragraphs: [
          `Para consultas sobre este aviso, propiedad intelectual, privacidad o funcionamiento del prototipo, escribe a ${CONTACT}.`,
        ],
      },
      {
        heading: '8. Ley aplicable',
        paragraphs: [
          'Este aviso se rige por la legislación de la República Bolivariana de Venezuela. Las controversias se someterán a los tribunales competentes de la Circunscripción Judicial del Estado Falcón, sin perjuicio de las normas de orden público que resulten aplicables.',
        ],
      },
    ],
  },
  {
    slug: 'terminos',
    title: 'Términos y Condiciones',
    summary:
      'Reglas de uso de FalconSync: cuenta, contenido, patrimonio, propiedad intelectual y responsabilidad.',
    version: VERSION,
    effectiveAt: new Date(EFFECTIVE_AT),
    sections: [
      {
        heading: '1. Aceptación y capacidad',
        paragraphs: [
          'Al crear una cuenta y marcar la casilla correspondiente, aceptas estos Términos y Condiciones y declaras que tienes al menos 18 años y capacidad legal para contratar. Si no estás de acuerdo, no uses el servicio.',
          'El servicio está dirigido a personas mayores de edad. No está diseñado para menores de 18 años y no recopila conscientemente sus datos. Si detectamos una cuenta de una persona menor, la suspenderemos y eliminaremos sus datos, salvo obligación legal de conservarlos.',
        ],
      },
      {
        heading: '2. Naturaleza académica del servicio',
        paragraphs: [
          'FalconSync es un prototipo académico sin fines comerciales. No cobra por el acceso, no vende datos y no garantiza disponibilidad continua. El servicio puede cambiar, suspenderse o cerrarse cuando termine la evaluación académica o por razones técnicas, de seguridad o legales.',
          'La información patrimonial es orientativa. No sustituye la señalización oficial, las instrucciones de las autoridades ni la evaluación de un especialista.',
        ],
      },
      {
        heading: '3. Descripción del servicio',
        paragraphs: [
          'FalconSync ofrece un mapa interactivo de Santa Ana de Coro, fichas de lugares, recorridos, check-ins, reportes ciudadanos de conservación, un asistente conversacional y funciones de perfil. Algunas funciones requieren una cuenta y un correo verificado.',
          'El asistente puede usar inteligencia artificial para responder. Sus respuestas son informativas, pueden contener errores y no constituyen una fuente histórica definitiva. Verifica siempre los datos críticos.',
        ],
      },
      {
        heading: '4. Cuenta y seguridad',
        paragraphs: [
          'Debes proporcionar un correo electrónico del que seas titular y mantenerlo verificado. La cuenta es personal. No compartas tu contraseña ni permitas que otra persona use tu sesión para actividades prohibidas.',
          'Debes notificarnos de inmediato cualquier acceso no autorizado a falconsyncgroup@gmail.com. Podemos suspender sesiones, pedir una nueva verificación o desactivar la cuenta si detectamos un riesgo de seguridad.',
          'Puedes solicitar la eliminación de tu cuenta y de los datos asociados. Algunos registros de consentimiento y seguridad pueden conservarse durante los plazos indicados en la Política de Privacidad para atender reclamaciones o requerimientos legales.',
        ],
      },
      {
        heading: '5. Uso aceptable',
        paragraphs: [
          'No está permitido:',
        ],
        items: [
          'Suplantar a otra persona o crear cuentas con datos falsos.',
          'Publicar contenido ilícito, difamatorio, discriminatorio, violento, sexual, acosador o que vulnere derechos de terceros.',
          'Subir imágenes de personas sin su consentimiento o imágenes de menores de edad.',
          'Extraer, automatizar o sobrecargar el servicio sin autorización, incluyendo scraping masivo, ataques o intentos de eludir límites.',
          'Introducir malware, intentar acceder a cuentas ajenas o alterar registros, mapas, reportes o evidencias.',
          'Usar la aplicación para actividades comerciales no autorizadas o para promocionar servicios ajenos.',
        ],
      },
      {
        heading: '6. Contenido que publicas',
        paragraphs: [
          'Conservas la titularidad de los textos, fotografías y reportes que publicas. Nos concedes una licencia no exclusiva, gratuita, revocable y limitada a operar, mostrar, moderar, conservar y mejorar el servicio, incluyendo la elaboración de copias de seguridad. Esta licencia termina cuando eliminas el contenido o tu cuenta, salvo las copias técnicas que deban mantenerse temporalmente por seguridad o respaldo.',
          'Declaras que tienes derechos sobre el contenido y, cuando aparecen personas identificables, que cuentas con su consentimiento. Nos autorizas a difuminar rostros, retirar imágenes o rechazar contenido por privacidad, derechos de autor o moderación.',
          'No publicamos contenido de menores de edad. Si detectamos una imagen de un menor, la retiramos.',
        ],
      },
      {
        heading: '7. Patrimonio e información de terceros',
        paragraphs: [
          'Los datos de lugares, coordenadas, fotografías históricas y textos pueden provenir de fuentes públicas, archivos, colaboradores o investigación del equipo. Procuramos citar la fuente y respetar licencias, pero no garantizamos que todo el material esté libre de errores o de derechos de terceros.',
          'Si eres titular de derechos y consideras que un contenido infringe tu obra, escribe a falconsyncgroup@gmail.com con la identificación del material, la prueba de titularidad y el enlace donde aparece. Retiraremos o suspenderemos el contenido mientras lo revisamos.',
        ],
      },
      {
        heading: '8. Propiedad intelectual de FalconSync',
        paragraphs: [
          'El nombre FalconSync, el logotipo, el personaje Chivito, la interfaz y los textos propios están protegidos por la legislación aplicable. No se concede licencia para usarlos fuera del servicio sin autorización escrita del equipo.',
          'El hecho de que una marca esté en trámite no autoriza a terceros a usarla. Tampoco se autoriza a presentar a FalconSync como marca registrada, adoptada por la UNEFA o avalada por una institución.',
        ],
      },
      {
        heading: '9. Disponibilidad y cambios',
        paragraphs: [
          'Podemos modificar funciones, corregir errores, suspender el servicio por mantenimiento o cerrar el prototipo. No garantizamos que el servicio esté libre de interrupciones ni que los datos se conserven indefinidamente.',
          'Si cambiamos estos Términos o la Política de Privacidad de forma sustancial, publicaremos una nueva versión y te pediremos que la aceptes antes de seguir usando las funciones que requieren cuenta. El registro de tu aceptación conserva la versión y el hash del texto que aceptaste.',
        ],
      },
      {
        heading: '10. Suspensión y terminación',
        paragraphs: [
          'Podemos suspender o terminar tu acceso si incumples estos Términos, si hay un riesgo de seguridad, si lo exige una autoridad o si el proyecto finaliza. Cuando sea posible, te informaremos por correo.',
          'Puedes dejar de usar el servicio en cualquier momento y solicitar la eliminación de tu cuenta. La terminación no afecta los derechos adquiridos ni las obligaciones de conservación legal.',
        ],
      },
      {
        heading: '11. Responsabilidad',
        paragraphs: [
          'El servicio se presta sin garantías de resultado. En la medida permitida por la ley, el equipo no responde por daños indirectos, lucro cesante, pérdida de oportunidades, inexactitudes del contenido, fallos de conectividad o actos de terceros.',
          'Nada en estos Términos excluye la responsabilidad por dolo, culpa grave o por derechos que la ley venezolana declare irrenunciables.',
        ],
      },
      {
        heading: '12. Privacidad y cookies',
        paragraphs: [
          'El tratamiento de datos personales se explica en la Política de Privacidad. El uso de cookies y almacenamiento local se explica en la Política de Cookies. Ambos documentos forman parte de estos Términos.',
        ],
      },
      {
        heading: '13. Ley aplicable y controversias',
        paragraphs: [
          'Estos Términos se rigen por la legislación de la República Bolivariana de Venezuela. Cualquier controversia se someterá a los tribunales competentes de la Circunscripción Judicial del Estado Falcón.',
          'Si el servicio llegara a tener pagos, se publicarían condiciones específicas y se respetarían los derechos del consumidor previstos en la ley venezolana, incluida la actuación de la Superintendencia Nacional para la Defensa de los Derechos Socioeconómicos (SUNDDE) cuando corresponda.',
        ],
      },
      {
        heading: '14. Contacto',
        paragraphs: [
          `Para dudas, reclamos o solicitudes relacionadas con estos Términos, escribe a ${CONTACT}.`,
        ],
      },
    ],
  },
  {
    slug: 'privacidad',
    title: 'Política de Privacidad',
    summary:
      'Qué datos recopila FalconSync, para qué, durante cuánto tiempo y cómo ejercer tus derechos.',
    version: VERSION,
    effectiveAt: new Date(EFFECTIVE_AT),
    sections: [
      {
        heading: '1. Responsable del tratamiento',
        paragraphs: [
          'El responsable es el equipo FalconSync, prototipo académico integrado por Isaac Martínez, Ángel Delmoral, Ángel Villanueva y Luis Romero, bajo la dirección académica del Ing. Leonel Antonio Córdova, en la UNEFA Falcón - Coro.',
          `Contacto de privacidad: ${CONTACT}. Domicilio de referencia: Coro, Estado Falcón, Venezuela. No existe RIF porque el proyecto no realiza actividad comercial.`,
        ],
      },
      {
        heading: '2. Datos que recopilamos',
        paragraphs: [
          'Recopilamos solo los datos necesarios para operar el prototipo:',
        ],
        items: [
          'Identificación y cuenta: nombre, apellido, nombre de usuario generado, correo electrónico y contraseña almacenada como hash.',
          'Perfil opcional: biografía breve y avatar si decides subirlo.',
          'Actividad: check-ins en lugares, recorridos completados, insignias y progreso.',
          'Reportes de conservación: texto, categoría, fotos y datos del lugar que decidas aportar.',
          'Evidencia de consentimiento: fecha y hora del servidor, documento y versión aceptados, hash del texto, correo verificado, método de aceptación, agente de usuario, idioma, origen y dirección IP o su hash.',
          'Datos técnicos de seguridad: registros de acceso, errores, sesiones y direcciones IP necesarias para prevenir abuso.',
        ],
      },
      {
        heading: '3. Datos que no recopilamos',
        paragraphs: [
          'No solicitamos cédula, RIF, pasaporte, fecha de nacimiento, teléfono, domicilio, datos bancarios, datos de salud, creencias, orientación sexual, origen étnico ni datos biométricos. No usamos cookies publicitarias ni creamos perfiles comerciales.',
          'Si una fotografía contiene metadatos EXIF, el servidor elimina los metadatos al procesarla. Las coordenadas exactas del check-in se validan en el servidor y se almacenan de forma redondeada, no como una ubicación precisa de tu domicilio.',
        ],
      },
      {
        heading: '4. Para qué usamos los datos',
        paragraphs: [
          'Usamos los datos para crear y verificar tu cuenta, autenticarte, mostrar tu perfil y progreso, registrar check-ins, recibir y moderar reportes, responder consultas, prevenir fraude y abuso, mantener la seguridad, cumplir obligaciones legales y demostrar que aceptaste los documentos legales.',
          'No usamos tus datos para publicidad, venta, perfilado comercial ni decisiones automatizadas con efectos legales. El asistente conversacional puede procesar el texto de tu consulta para generar una respuesta, pero no lo usa para identificarte ni para entrenar modelos con tus datos.',
        ],
      },
      {
        heading: '5. Bases jurídicas',
        paragraphs: [
          'Tratamos los datos de cuenta y de uso sobre la base de tu consentimiento y de la ejecución del servicio que solicitas. El registro de consentimiento y los datos de seguridad se tratan para cumplir obligaciones legales y para la defensa de derechos.',
          'La Constitución de la República Bolivariana de Venezuela protege la privacidad, la intimidad y el acceso a los datos personales (artículos 28 y 60). El Decreto-Ley N.º 1.204 sobre Mensajes de Datos y Firmas Electrónicas regula el consentimiento, la información y la finalidad del tratamiento (artículos 4, 7 y 8). La Ley Especial contra los Delitos Informáticos sanciona el acceso y la divulgación indebida de datos (artículos 20 a 22).',
          'Cuando la ley exija una base distinta, la identificaremos antes de tratar el dato.',
        ],
      },
      {
        heading: '6. Cookies y almacenamiento local',
        paragraphs: [
          'Usamos una cookie técnica de sesión llamada falconsync_refresh, necesaria para mantener tu sesión. No usamos cookies de analítica, publicidad ni seguimiento. El detalle está en la Política de Cookies.',
        ],
      },
      {
        heading: '7. Conservación',
        paragraphs: [
          'Conservamos los datos de la cuenta mientras esté activa. Si solicitas la eliminación, borramos el perfil, el contenido asociado y las imágenes en un plazo máximo de 30 días, salvo que exista una obligación legal o una reclamación pendiente.',
          'Las cuentas que no verifican su correo se eliminan a los 7 días. Los registros de consentimiento y su evidencia de red se conservan hasta 5 años para poder demostrar la aceptación ante una autoridad o un tribunal. Los registros técnicos de seguridad se conservan hasta 90 días. Las copias de respaldo rotan y se eliminan en un plazo máximo de 90 días.',
          'Cuando termina el plazo, los datos se eliminan o se anonimizan de forma irreversible.',
        ],
      },
      {
        heading: '8. Destinatarios y transferencias',
        paragraphs: [
          'No vendemos ni alquilamos datos. Solo los comparten los miembros del equipo que necesitan acceder para operar el prototipo, y los proveedores estrictamente necesarios: alojamiento, base de datos, envío de correo y almacenamiento de archivos. Estos proveedores actúan por cuenta del equipo y deben proteger la información.',
          'Algunos proveedores pueden estar ubicados fuera de Venezuela. Cuando eso ocurra, la transferencia se limitará a lo necesario para prestar el servicio y se apoyará en tu consentimiento o en una base legal aplicable. No transferimos datos a países con protección inadecuada si la ley lo prohíbe.',
          'Podemos divulgar datos si una autoridad competente lo exige mediante el procedimiento legal correspondiente. En ese caso, verificamos la solicitud y limitamos la entrega a lo estrictamente requerido.',
        ],
      },
      {
        heading: '9. Seguridad',
        paragraphs: [
          'Aplicamos medidas técnicas y organizativas razonables: contraseñas con bcrypt, tokens de sesión firmados, cookie HttpOnly y SameSite, verificación de correo, límites de intentos, validación de archivos, separación de evidencias privadas, registro de auditoría y acceso restringido por roles.',
          'Ningún sistema es invulnerable. Si ocurre un incidente que afecte tus datos, lo investigaremos, lo contendremos y notificaremos a las personas afectadas y a las autoridades cuando corresponda.',
        ],
      },
      {
        heading: '10. Tus derechos',
        paragraphs: [
          'Puedes solicitar acceso, rectificación, actualización, eliminación, oposición, limitación y portabilidad de tus datos, así como retirar tu consentimiento. También puedes pedir una copia de los registros de consentimiento que te correspondan.',
          `Para ejercerlos, escribe a ${CONTACT} desde el correo registrado o acredita tu identidad por un medio razonable. Responderemos en un plazo máximo de 30 días hábiles. Si la solicitud es manifiestamente infundada o repetitiva, podemos pedir una aclaración o cobrar solo el costo técnico cuando la ley lo permita.`,
          'Retirar el consentimiento no afecta la licitud del tratamiento previo. Si el consentimiento es necesario para usar una función, al retirarlo dejaremos de prestarla y podremos cerrar la cuenta.',
        ],
      },
      {
        heading: '11. Menores de edad',
        paragraphs: [
          'El servicio es para personas mayores de 18 años. No recopilamos conscientemente datos de menores. Si eres padre, madre o representante y detectas que un menor creó una cuenta, escríbenos y la eliminaremos.',
        ],
      },
      {
        heading: '12. Decisiones automatizadas y asistente',
        paragraphs: [
          'No tomamos decisiones que produzcan efectos jurídicos o significativos sobre ti mediante perfiles automatizados. El asistente genera respuestas con apoyo de modelos de lenguaje; pueden ser inexactas. No uses sus respuestas como única base para una decisión importante.',
        ],
      },
      {
        heading: '13. Cambios',
        paragraphs: [
          'Si modificamos esta política de forma sustancial, publicaremos una nueva versión, actualizaremos la fecha y te pediremos una nueva aceptación antes de continuar con las funciones que requieren cuenta. Conservaremos la versión y el hash que aceptaste.',
        ],
      },
      {
        heading: '14. Autoridad y reclamos',
        paragraphs: [
          'En Venezuela no existe una autoridad administrativa especializada equivalente a una superintendencia de protección de datos. Puedes acudir a los tribunales competentes mediante la acción de hábeas data o las vías constitucionales y legales correspondientes. También puedes presentar una queja ante la Defensoría del Pueblo si consideras que se afectaron tus derechos.',
          `Antes de acudir a una instancia externa, puedes escribirnos a ${CONTACT}; atenderemos tu reclamo y documentaremos la respuesta.`,
        ],
      },
    ],
  },
  {
    slug: 'cookies',
    title: 'Política de Cookies',
    summary:
      'FalconSync solo usa una cookie técnica de sesión. No hay analítica, publicidad ni seguimiento.',
    version: VERSION,
    effectiveAt: new Date(EFFECTIVE_AT),
    sections: [
      {
        heading: '1. Qué son las cookies',
        paragraphs: [
          'Una cookie es un pequeño archivo que un sitio guarda en tu navegador para recordar información. También puede usarse almacenamiento local del navegador (localStorage) para preferencias que no se envían en cada petición.',
        ],
      },
      {
        heading: '2. Cookies propias',
        paragraphs: [
          'FalconSync usa únicamente la cookie técnica falconsync_refresh. No es una cookie de publicidad, analítica ni seguimiento. Sin ella no se puede mantener la sesión iniciada.',
        ],
        items: [
          'Nombre: falconsync_refresh.',
          'Finalidad: mantener la sesión y permitir la renovación segura del acceso.',
          'Titularidad: FalconSync.',
          'Duración: 7 días, salvo que cierres sesión antes.',
          'Atributos: HttpOnly, SameSite=Strict, Path=/api/auth; Secure cuando el sitio usa HTTPS.',
          'Datos: un token de renovación firmado; no contiene tu contraseña ni datos de navegación.',
        ],
      },
      {
        heading: '3. Almacenamiento local',
        paragraphs: [
          'El navegador puede guardar una preferencia para recordar si el sonido de la interfaz está activado. Esa preferencia se queda en tu dispositivo y no se envía al servidor. No usamos localStorage para publicidad ni para identificarte entre sitios.',
        ],
      },
      {
        heading: '4. Recursos de terceros',
        paragraphs: [
          'El mapa carga teselas de OpenStreetMap. Al hacerlo, tu navegador se conecta a servidores de OpenStreetMap, que pueden recibir tu dirección IP, el tipo de navegador y la tesela solicitada. FalconSync no controla esos registros ni instala cookies de OpenStreetMap. Consulta su política de privacidad y atribución.',
          'No cargamos Google Analytics, Meta Pixel, TikTok Pixel, Hotjar, publicidad ni botones sociales que rastreen tu navegación.',
        ],
      },
      {
        heading: '5. Por qué no hay banner de cookies',
        paragraphs: [
          'La cookie falconsync_refresh es estrictamente necesaria para prestar el servicio solicitado. No se usa para analítica, publicidad ni perfilado. Por eso no mostramos un banner de consentimiento para cookies no esenciales: no existen.',
          'Si en el futuro incorporamos analítica, publicidad o cualquier cookie no esencial, publicaremos una nueva versión de esta política, implementaremos un mecanismo de consentimiento previo y permitiremos rechazar sin bloquear el acceso básico.',
        ],
      },
      {
        heading: '6. Cómo eliminar la cookie',
        paragraphs: [
          'Puedes cerrar sesión desde la aplicación o borrar las cookies y el almacenamiento local desde la configuración de tu navegador. Si borras falconsync_refresh, se cerrará tu sesión y tendrás que iniciar sesión de nuevo.',
          'Bloquear todas las cookies puede impedir el funcionamiento del inicio de sesión. La aplicación no usa la cookie para rastrearte fuera de FalconSync.',
        ],
      },
      {
        heading: '7. Cambios y contacto',
        paragraphs: [
          `Si cambiamos el uso de cookies, actualizaremos esta política y pediremos el consentimiento que corresponda. Para dudas, escribe a ${CONTACT}.`,
        ],
      },
    ],
  },
  {
    slug: 'reembolsos',
    title: 'Política de Reembolsos',
    summary:
      'FalconSync es un prototipo académico gratuito: no hay pagos, suscripciones ni reembolsos.',
    version: VERSION,
    effectiveAt: new Date(EFFECTIVE_AT),
    sections: [
      {
        heading: '1. Servicio gratuito',
        paragraphs: [
          'FalconSync es un prototipo académico sin fines comerciales. El acceso al mapa, a las fichas de lugares, a los recorridos, al asistente y a las funciones de cuenta es gratuito.',
          'No existe pasarela de pago, checkout, suscripción, plan premium, donación obligatoria ni cobro por uso. No solicitamos datos de tarjeta, cuenta bancaria ni moneda digital.',
        ],
      },
      {
        heading: '2. Reembolsos',
        paragraphs: [
          'Como no se realizan cobros, no hay sumas que reembolsar. Si en el futuro se incorpora un servicio pagado, se publicarán precios, condiciones, medios de pago, política de cancelación y procedimiento de reembolso antes de habilitar el cobro, y se pedirá una aceptación separada.',
        ],
      },
      {
        heading: '3. Derechos del consumidor',
        paragraphs: [
          'La presente política no limita los derechos que la Ley Orgánica de Protección al Consumidor y al Usuario y demás normas venezolanas reconozcan. Si en el futuro existe una relación de consumo onerosa, el usuario podrá acudir a la Superintendencia Nacional para la Defensa de los Derechos Socioeconómicos (SUNDDE) y a los tribunales competentes.',
          'Mientras el servicio sea gratuito y no exista una relación de consumo onerosa, las consultas se atienden directamente por el equipo.',
        ],
      },
      {
        heading: '4. Contacto',
        paragraphs: [
          `Para cualquier duda sobre esta política, escribe a ${CONTACT}.`,
        ],
      },
    ],
  },
];

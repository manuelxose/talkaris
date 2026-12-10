import type { BlogPostDetail, BlogPostSummary } from "../core/models";

/**
 * Editorial articles that ship with the site. Posts published from Auctorio through the API are
 * merged on top of these (same slug wins from the API), so the blog is never empty.
 * Every claim here is a product fact already stated elsewhere on the site.
 */
type Locale = "es" | "en";

interface Article {
  slug: string;
  category: Record<Locale, string>;
  title: Record<Locale, string>;
  summary: Record<Locale, string>;
  seoTitle: Record<Locale, string>;
  tags: Record<Locale, string[]>;
  bodyHtml: Record<Locale, string>;
}

const PUBLISHED = "2026-12-04T09:00:00.000Z";

const ARTICLES: Article[] = [
  {
    slug: "como-anadir-un-chatbot-con-ia-a-tu-web",
    category: { es: "Guía", en: "Guide" },
    title: {
      es: "Cómo añadir un chatbot con IA a tu web sin tocar tu stack",
      en: "How to add an AI chatbot to your website without touching your stack",
    },
    summary: {
      es: "Los pasos reales para poner un asistente con IA en tu web: conectar contenido, ajustar la marca, pegar una línea de código y medir qué preguntan tus visitantes.",
      en: "The real steps to put an AI assistant on your site: connect content, set the brand, paste one line of code and measure what visitors ask.",
    },
    seoTitle: {
      es: "Cómo añadir un chatbot con IA a tu web | Guía paso a paso",
      en: "How to add an AI chatbot to your website | Step-by-step guide",
    },
    tags: { es: ["chatbot con ia para web", "instalación", "widget"], en: ["ai chatbot for website", "installation", "widget"] },
    bodyHtml: {
      es: `
<p>Un chatbot con IA para tu web solo es útil si responde con información correcta de tu negocio. Por eso el orden importa: primero el contenido, después la apariencia y al final la instalación.</p>
<h2>1. Conecta el contenido que ya tienes</h2>
<p>El asistente aprende de tus fuentes, no de internet. En Talkaris puedes añadir tu <strong>sitemap</strong>, páginas HTML, PDF, markdown, vídeos de YouTube, Notion o archivos que se procesan con Gemini. Empieza por lo que más preguntan tus clientes: precios, planes, integraciones y soporte.</p>
<ul>
<li>Prioriza páginas actualizadas frente a documentos antiguos.</li>
<li>Evita duplicados: si dos documentos dicen cosas distintas, el asistente dudará.</li>
<li>Reindexa cuando cambies precios o condiciones.</li>
</ul>
<h2>2. Define el tono y el siguiente paso</h2>
<p>Configura el nombre del asistente, el mensaje de bienvenida, las preguntas sugeridas y el CTA principal, por ejemplo solicitar una demo. Un buen chatbot no solo responde: sabe cuándo proponer el siguiente paso comercial.</p>
<h2>3. Ajusta la marca del widget</h2>
<p>Colores, texto del botón y forma del lanzador se configuran por proyecto, así que cada marca o web puede tener su propio widget sin desarrollar nada.</p>
<h2>4. Pega una línea de código</h2>
<p>La instalación es un snippet con tu <em>site key</em> que se pega antes de cerrar la etiqueta <code>&lt;/body&gt;</code>. Funciona en cualquier web, sin dependencias de build y sin cambiar tu stack.</p>
<pre><code>&lt;script async src="https://talkaris.com/widget/embed.js" data-site-key="TU_SITE_KEY" data-api-base="https://talkaris.com/api"&gt;&lt;/script&gt;</code></pre>
<h2>5. Mide y mejora</h2>
<p>Revisa las conversaciones, los leads capturados y las preguntas sin buena respuesta. Esas preguntas te dicen qué contenido falta en tu web, y mejorarlo ayuda también a tu SEO.</p>
<p>Si quieres verlo con tu propio contenido, <a href="/solicitar-demo">solicita una demo</a> y lo montamos sobre tu web.</p>`,
      en: `
<p>An AI chatbot on your website is only useful if it answers with correct information about your business. That is why order matters: content first, then appearance, and installation last.</p>
<h2>1. Connect the content you already have</h2>
<p>The assistant learns from your sources, not from the internet. In Talkaris you can add your <strong>sitemap</strong>, HTML pages, PDFs, markdown, YouTube videos, Notion or files processed with Gemini. Start with what customers ask most: pricing, plans, integrations and support.</p>
<ul>
<li>Prefer up-to-date pages over old documents.</li>
<li>Avoid duplicates: if two documents disagree, the assistant will hesitate.</li>
<li>Reindex whenever pricing or terms change.</li>
</ul>
<h2>2. Set the tone and the next step</h2>
<p>Configure the assistant's name, welcome message, suggested questions and main CTA, such as requesting a demo. A good chatbot does not just answer: it knows when to suggest the next commercial step.</p>
<h2>3. Brand the widget</h2>
<p>Colours, button copy and launcher shape are set per project, so every brand or site can have its own widget without development work.</p>
<h2>4. Paste one line of code</h2>
<p>Installation is a snippet with your <em>site key</em> pasted before the closing <code>&lt;/body&gt;</code> tag. It works on any website, with no build dependencies and no changes to your stack.</p>
<pre><code>&lt;script async src="https://talkaris.com/widget/embed.js" data-site-key="YOUR_SITE_KEY" data-api-base="https://talkaris.com/api"&gt;&lt;/script&gt;</code></pre>
<h2>5. Measure and improve</h2>
<p>Review conversations, captured leads and questions without a good answer. Those questions show which content your site is missing, and fixing it helps your SEO too.</p>
<p>To see it with your own content, <a href="/en/request-demo">request a demo</a> and we will set it up on your site.</p>`,
    },
  },
  {
    slug: "preparar-documentacion-para-un-chatbot",
    category: { es: "Conocimiento", en: "Knowledge" },
    title: {
      es: "Cómo preparar tu documentación para que un chatbot responda bien",
      en: "How to prepare your documentation so a chatbot answers well",
    },
    summary: {
      es: "La calidad de las respuestas depende de las fuentes. Qué contenido conectar, cómo estructurarlo y cómo mantenerlo al día.",
      en: "Answer quality depends on the sources. What content to connect, how to structure it and how to keep it current.",
    },
    seoTitle: {
      es: "Preparar documentación para un chatbot con IA",
      en: "Preparing documentation for an AI chatbot",
    },
    tags: { es: ["base de conocimiento", "documentación", "rag"], en: ["knowledge base", "documentation", "rag"] },
    bodyHtml: {
      es: `
<p>Cuando un chatbot responde mal, casi nunca es culpa del modelo. Lo habitual es que la información no exista, esté repartida en sitios distintos o se contradiga. Preparar bien las fuentes es el trabajo que más mejora las respuestas.</p>
<h2>Empieza por las preguntas, no por los documentos</h2>
<p>Haz una lista de las 20 preguntas que más recibe tu equipo de ventas y de soporte. Después comprueba que cada una tiene una respuesta clara en alguna página o documento. Lo que no esté escrito, el asistente no lo sabrá.</p>
<h2>Una idea por sección</h2>
<p>Los asistentes buscan fragmentos relevantes antes de responder. Las páginas con títulos claros y secciones cortas se encuentran mejor que un PDF largo sin estructura.</p>
<ul>
<li>Usa títulos que sean preguntas o afirmaciones concretas.</li>
<li>Pon precios, límites y condiciones en texto, no solo en imágenes.</li>
<li>Elimina versiones antiguas o márcalas como obsoletas.</li>
</ul>
<h2>Elige bien el formato</h2>
<p>Talkaris admite sitemap, HTML, PDF, markdown, YouTube, Notion y archivos procesados con Gemini. El sitemap es la forma más rápida de cubrir una web entera; el markdown es ideal para documentación técnica que cambia a menudo.</p>
<h2>Respuestas con fuentes</h2>
<p>Cada respuesta cita de dónde sale la información. Eso da confianza al visitante y te permite detectar enseguida qué documento corregir cuando algo no cuadra.</p>
<h2>Mantenimiento</h2>
<p>Programa reindexaciones y revisa las preguntas sin respuesta cada semana. Es la forma más barata de mejorar tanto el chatbot como el contenido de tu web.</p>`,
      en: `
<p>When a chatbot answers badly, the model is rarely to blame. Usually the information does not exist, is scattered across places or contradicts itself. Preparing your sources well is the work that improves answers the most.</p>
<h2>Start with questions, not documents</h2>
<p>List the 20 questions your sales and support teams get most often. Then check that each has a clear answer on some page or document. If it is not written down, the assistant will not know it.</p>
<h2>One idea per section</h2>
<p>Assistants retrieve relevant passages before answering. Pages with clear headings and short sections are found more easily than a long, unstructured PDF.</p>
<ul>
<li>Use headings that are questions or concrete statements.</li>
<li>Put prices, limits and terms in text, not only in images.</li>
<li>Remove old versions or mark them as obsolete.</li>
</ul>
<h2>Pick the right format</h2>
<p>Talkaris supports sitemaps, HTML, PDF, markdown, YouTube, Notion and files processed with Gemini. A sitemap is the fastest way to cover a whole site; markdown is ideal for technical documentation that changes often.</p>
<h2>Answers with sources</h2>
<p>Every answer cites where the information comes from. That builds trust with visitors and shows you immediately which document to fix when something is off.</p>
<h2>Maintenance</h2>
<p>Schedule reindexing and review unanswered questions every week. It is the cheapest way to improve both the chatbot and your website content.</p>`,
    },
  },
  {
    slug: "handover-humano-chatbot",
    category: { es: "Soporte", en: "Support" },
    title: {
      es: "Cuándo debe un chatbot pasar la conversación a una persona",
      en: "When a chatbot should hand the conversation to a person",
    },
    summary: {
      es: "Un buen asistente sabe cuándo no responder. Señales para escalar a tu equipo y cómo hacerlo sin que el cliente repita nada.",
      en: "A good assistant knows when not to answer. Signals to escalate to your team and how to do it without the customer repeating themselves.",
    },
    seoTitle: {
      es: "Handover humano en chatbots: cuándo escalar",
      en: "Human handover in chatbots: when to escalate",
    },
    tags: { es: ["handover", "soporte", "atención al cliente"], en: ["handover", "support", "customer service"] },
    bodyHtml: {
      es: `
<p>Automatizar respuestas no significa dejar al cliente solo. Los mejores chatbots resuelven lo repetitivo y saben apartarse cuando una persona aporta más.</p>
<h2>Señales para escalar</h2>
<ul>
<li><strong>El cliente lo pide.</strong> Si alguien quiere hablar con una persona, el asistente no debe insistir.</li>
<li><strong>No hay fuente fiable.</strong> Si la respuesta no está en la documentación, es mejor derivar que improvisar.</li>
<li><strong>Intención comercial clara.</strong> Una pregunta de presupuesto o una petición de demo merece atención directa.</li>
<li><strong>Casos sensibles.</strong> Incidencias de facturación, quejas o datos personales.</li>
</ul>
<h2>Que nadie repita nada</h2>
<p>El handover funciona cuando tu equipo recibe la conversación completa: qué preguntó el cliente, qué se le respondió y con qué fuentes. En Talkaris el cliente puede pedir que una persona le contacte desde el propio widget: deja su email y la solicitud llega a tu equipo con toda la conversación. No es un chat en directo; tu equipo responde por email.</p>
<h2>Leads, no solo tickets</h2>
<p>Muchas conversaciones que acaban en una persona son oportunidades. Captar nombre, email y necesidad dentro del chat permite que ventas continúe desde donde lo dejó el asistente.</p>
<h2>Mide el equilibrio</h2>
<p>Revisa qué porcentaje de conversaciones se resuelve sin tu equipo y cuáles se escalan. Si se escalan preguntas repetitivas, falta contenido; si se resuelven casos que deberían escalar, ajusta las reglas.</p>`,
      en: `
<p>Automating answers does not mean leaving customers on their own. The best chatbots handle the repetitive work and step aside when a person adds more value.</p>
<h2>Signals to escalate</h2>
<ul>
<li><strong>The customer asks for it.</strong> If someone wants a person, the assistant should not insist.</li>
<li><strong>There is no reliable source.</strong> If the answer is not in the documentation, handing over beats improvising.</li>
<li><strong>Clear buying intent.</strong> A pricing question or a demo request deserves direct attention.</li>
<li><strong>Sensitive cases.</strong> Billing issues, complaints or personal data.</li>
</ul>
<h2>Nobody repeats anything</h2>
<p>Handover works when your team gets the full conversation: what the customer asked, what was answered and from which sources. In Talkaris the customer can ask a person to contact them from the widget itself: they leave their email and the request reaches your team with the whole conversation. It is not a live chat; your team replies by email.</p>
<h2>Leads, not just tickets</h2>
<p>Many conversations that end with a person are opportunities. Capturing name, email and need inside the chat lets sales pick up where the assistant left off.</p>
<h2>Measure the balance</h2>
<p>Track how many conversations are resolved without your team and which ones escalate. If repetitive questions escalate, content is missing; if cases that should escalate get resolved, adjust the rules.</p>`,
    },
  },
  {
    slug: "elegir-modelo-ia-chatbot",
    category: { es: "IA", en: "AI" },
    title: {
      es: "OpenAI, Anthropic, Gemini o DeepSeek: cómo elegir el modelo de tu chatbot",
      en: "OpenAI, Anthropic, Gemini or DeepSeek: choosing your chatbot's model",
    },
    summary: {
      es: "No hay un modelo mejor para todo. Criterios prácticos para elegir por proyecto y por qué conviene poder cambiar sin rehacer la integración.",
      en: "No model is best at everything. Practical criteria for choosing per project, and why you want to switch without redoing the integration.",
    },
    seoTitle: {
      es: "Cómo elegir el modelo de IA para tu chatbot",
      en: "How to choose the AI model for your chatbot",
    },
    tags: { es: ["llm", "openai", "anthropic", "gemini", "deepseek"], en: ["llm", "openai", "anthropic", "gemini", "deepseek"] },
    bodyHtml: {
      es: `
<p>Elegir el modelo de lenguaje es una decisión técnica con impacto en coste, calidad y privacidad. La buena noticia: si tu plataforma lo permite, no tienes que decidirlo para siempre.</p>
<h2>Qué mirar al elegir</h2>
<ul>
<li><strong>Calidad en tu idioma y dominio.</strong> Prueba con tus preguntas reales, no con ejemplos genéricos.</li>
<li><strong>Coste por conversación.</strong> Un asistente de preventa con mucho volumen no necesita el modelo más caro.</li>
<li><strong>Velocidad.</strong> En un chat, la latencia se nota más que en otras tareas.</li>
<li><strong>Requisitos de datos.</strong> Revisa dónde se procesan los datos y qué exige tu política interna.</li>
</ul>
<h2>Un modelo por proyecto</h2>
<p>En Talkaris puedes usar OpenAI, Anthropic, Google Gemini o DeepSeek y elegir el modelo por proyecto. Así un asistente de soporte técnico y otro de captación pueden usar modelos distintos con la misma base de conocimiento y el mismo widget.</p>
<h2>Cambiar sin rehacer nada</h2>
<p>Los modelos mejoran cada pocos meses. Si cambiar de proveedor obliga a reintegrar el widget o reindexar todo, te quedas atado. Separar el modelo de la integración te permite probar, comparar y quedarte con el que mejor funcione.</p>
<h2>Las fuentes pesan más que el modelo</h2>
<p>Con buena documentación, casi cualquier modelo actual da respuestas útiles. Con mala documentación, ninguno lo hará. Antes de cambiar de modelo, revisa las preguntas sin respuesta.</p>`,
      en: `
<p>Choosing the language model is a technical decision that affects cost, quality and privacy. The good news: if your platform allows it, you do not have to decide forever.</p>
<h2>What to look at</h2>
<ul>
<li><strong>Quality in your language and domain.</strong> Test with your real questions, not generic examples.</li>
<li><strong>Cost per conversation.</strong> A high-volume pre-sales assistant does not need the most expensive model.</li>
<li><strong>Speed.</strong> Latency is more noticeable in chat than in other tasks.</li>
<li><strong>Data requirements.</strong> Check where data is processed and what your internal policy requires.</li>
</ul>
<h2>One model per project</h2>
<p>In Talkaris you can use OpenAI, Anthropic, Google Gemini or DeepSeek and choose the model per project. A technical support assistant and a lead capture assistant can use different models with the same knowledge base and the same widget.</p>
<h2>Switch without redoing anything</h2>
<p>Models improve every few months. If switching providers means re-integrating the widget or reindexing everything, you are locked in. Separating the model from the integration lets you test, compare and keep the one that works best.</p>
<h2>Sources matter more than the model</h2>
<p>With good documentation, almost any current model gives useful answers. With poor documentation, none will. Before switching models, review the unanswered questions.</p>`,
    },
  },
];

function toDetail(article: Article, locale: Locale): BlogPostDetail {
  return {
    id: `static-${article.slug}-${locale}`,
    slug: article.slug,
    locale,
    title: article.title[locale],
    summary: article.summary[locale],
    imageUrl: null,
    tags: article.tags[locale],
    author: locale === "es" ? "Equipo Talkaris" : "Talkaris team",
    category: article.category[locale],
    status: "publish",
    seoTitle: article.seoTitle[locale],
    seoDescription: article.summary[locale],
    publishedAt: PUBLISHED,
    createdAt: PUBLISHED,
    updatedAt: PUBLISHED,
    publicUrl: locale === "en" ? `/en/blog/${article.slug}` : `/blog/${article.slug}`,
    bodyHtml: article.bodyHtml[locale].trim(),
  };
}

export function getStaticBlogPosts(locale: Locale): BlogPostSummary[] {
  return ARTICLES.map((article) => {
    const { bodyHtml: _body, ...summary } = toDetail(article, locale);
    return summary;
  });
}

export function getStaticBlogPost(slug: string, locale: Locale): BlogPostDetail | null {
  const article = ARTICLES.find((item) => item.slug === slug);
  return article ? toDetail(article, locale) : null;
}

/** API posts first (they can override a static slug), then the shipped articles, newest first. */
export function mergeBlogPosts(apiPosts: BlogPostSummary[], locale: Locale): BlogPostSummary[] {
  const seen = new Set(apiPosts.map((post) => post.slug));
  const merged = [...apiPosts, ...getStaticBlogPosts(locale).filter((post) => !seen.has(post.slug))];
  return merged.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}

export const STATIC_BLOG_SLUGS = ARTICLES.map((article) => article.slug);

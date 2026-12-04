import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ActivatedRoute, RouterModule } from "@angular/router";
import { getStaticBlogPost, mergeBlogPosts } from "../content/blog-articles";
import { DEFAULT_PORTAL_SETTINGS, getPublicNavigation, PublicLocale } from "../content/public-site";
import { BlogPostDetail, BlogPostSummary, PlatformPublicResponse, PortalSettings } from "../core/models";
import { PortalApiService } from "../core/portal-api.service";
import { buildBlogArticleSeo } from "../services/seo-utils";
import { SeoService } from "../services/seo.service";
import { MarketingFrameComponent } from "../shared/marketing-frame.component";
import { CkIconComponent } from "../cockpit/shell/ck-icon.component";

@Component({
  selector: "app-blog-article-page",
  standalone: true,
  imports: [CommonModule, RouterModule, MarketingFrameComponent, CkIconComponent],
  template: `
    <app-marketing-frame
      [locale]="locale"
      [platform]="platform"
      [navigation]="navigation"
      [alternatePath]="alternatePath"
      [ctaLabel]="es ? 'Solicitar demo' : 'Request demo'"
      [ctaPath]="demoPath"
    >
      @if (post) {
        <article id="main-content">
          <header class="mk-hero mk-article__hero">
            <div class="mk-wrap mk-article__wrap">
              <nav class="mk-crumbs" aria-label="Breadcrumb">
                <a [routerLink]="es ? '/' : '/en'">{{ es ? "Inicio" : "Home" }}</a>
                <span aria-hidden="true">/</span>
                <a [routerLink]="blogPath">Blog</a>
              </nav>
              <p class="mk-eyebrow">{{ post.category || "Editorial" }}</p>
              <h1 class="mk-h1 mk-article__title">{{ post.title }}</h1>
              <p class="mk-lede">{{ post.summary }}</p>
              <p class="mk-article__meta">
                <span class="mk-avatar">T</span>
                <span>{{ post.author }}</span>
                <span aria-hidden="true">·</span>
                <time [attr.datetime]="post.publishedAt">{{ formatDate(post.publishedAt) }}</time>
                @if (readingTime > 0) {
                  <span aria-hidden="true">·</span>
                  <span>{{ readingTime }} {{ es ? "min de lectura" : "min read" }}</span>
                }
              </p>
            </div>
          </header>

          <div class="mk-wrap mk-article__layout">
            <div class="mk-prose" [innerHTML]="post.bodyHtml"></div>
            <aside class="mk-article__aside">
              <div class="mk-card">
                <p class="mk-card__eyebrow">{{ es ? "Siguiente paso" : "Next step" }}</p>
                <h2 class="mk-h3">{{ es ? "Pruébalo con tu propio contenido" : "Try it with your own content" }}</h2>
                <p>{{ es ? "Montamos un asistente sobre tu web y tus documentos para que veas las respuestas reales." : "We set up an assistant on your site and documents so you can see real answers." }}</p>
                <a class="mk-btn mk-btn--ink" [routerLink]="demoPath">{{ es ? "Solicitar demo" : "Request demo" }} <ck-icon name="arrow" /></a>
              </div>
            </aside>
          </div>

          @if (related.length) {
            <section class="mk-section mk-section--last">
              <div class="mk-wrap">
                <header class="mk-head"><h2 class="mk-h2">{{ es ? "Sigue leyendo" : "Keep reading" }}</h2></header>
                <div class="mk-grid mk-grid--3">
                  @for (item of related; track item.slug) {
                    <a class="mk-card mk-post-card" [routerLink]="articlePath(item)">
                      <span class="mk-chip">{{ item.category || "Editorial" }}</span>
                      <h3 class="mk-h3">{{ item.title }}</h3>
                      <p>{{ item.summary }}</p>
                      <span class="mk-post-card__more">{{ es ? "Leer artículo" : "Read article" }} <ck-icon name="arrow" /></span>
                    </a>
                  }
                </div>
              </div>
            </section>
          }
        </article>
      } @else {
        <section class="mk-hero mk-section--last" id="main-content">
          <div class="mk-wrap mk-article__wrap">
            <p class="mk-eyebrow">{{ es ? "No encontrado" : "Not found" }}</p>
            <h1 class="mk-h1">{{ es ? "Este artículo no está disponible" : "This article is not available" }}</h1>
            <p class="mk-lede">{{ es ? "Puede que siga en borrador, que se haya despublicado o que la URL ya no exista." : "It may still be a draft, it may have been unpublished, or the URL may no longer exist." }}</p>
            <div class="mk-actions">
              <a class="mk-btn mk-btn--ink mk-btn--lg" [routerLink]="blogPath">{{ es ? "Volver al blog" : "Back to blog" }}</a>
              <a class="mk-btn mk-btn--glass mk-btn--lg" [routerLink]="es ? '/' : '/en'">{{ es ? "Ir al inicio" : "Go home" }}</a>
            </div>
          </div>
        </section>
      }
    </app-marketing-frame>
  `,
})
export class BlogArticlePageComponent implements OnInit {
  locale: PublicLocale = "es";
  platform: PortalSettings = DEFAULT_PORTAL_SETTINGS;
  navigation = getPublicNavigation("es");
  post: BlogPostDetail | null = null;
  related: BlogPostSummary[] = [];
  readingTime = 0;
  private slug = "";

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: PortalApiService,
    private readonly seo: SeoService
  ) {}

  get es(): boolean { return this.locale === "es"; }
  get blogPath(): string { return this.es ? "/blog" : "/en/blog"; }
  get demoPath(): string { return this.es ? "/solicitar-demo" : "/en/request-demo"; }
  get alternatePath(): string {
    if (!this.slug) return this.es ? "/en/blog" : "/blog";
    return this.es ? `/en/blog/${this.slug}` : `/blog/${this.slug}`;
  }

  formatDate(value: string | null): string {
    return value ? new Date(value).toLocaleDateString(this.es ? "es-ES" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "";
  }

  articlePath(post: BlogPostSummary): string {
    return post.locale === "en" ? `/en/blog/${post.slug}` : `/blog/${post.slug}`;
  }

  async ngOnInit(): Promise<void> {
    this.locale = this.route.snapshot.data["locale"] as PublicLocale;
    this.navigation = getPublicNavigation(this.locale);
    this.slug = String(this.route.snapshot.paramMap.get("slug") || "").trim();

    try {
      const publicData: PlatformPublicResponse = await this.api.publicPlatform();
      this.platform = publicData.platform;
    } catch {
      this.platform = DEFAULT_PORTAL_SETTINGS;
    }

    if (!this.slug) {
      return;
    }

    try {
      this.post = await this.api.publicBlogPost(this.slug);
    } catch {
      this.post = getStaticBlogPost(this.slug, this.locale);
    }
    if (!this.post) {
      return;
    }

    const words = this.post.bodyHtml.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
    this.readingTime = Math.max(1, Math.round(words / 200));

    let apiPosts: BlogPostSummary[] = [];
    try {
      apiPosts = (await this.api.publicBlog(this.locale, 12)).items;
    } catch {
      apiPosts = [];
    }
    this.related = mergeBlogPosts(apiPosts, this.locale).filter((item) => item.slug !== this.slug).slice(0, 3);

    this.seo.update(
      buildBlogArticleSeo(
        {
          title: this.post.seoTitle || this.post.title,
          description: this.post.seoDescription || this.post.summary,
          path: this.articlePath(this.post),
          locale: this.post.locale,
          imageUrl: this.post.imageUrl,
          author: this.post.author,
          publishedAt: this.post.publishedAt,
        },
        this.platform,
        this.platform.portalBaseUrl
      )
    );
  }
}

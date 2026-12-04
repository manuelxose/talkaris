import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, RouterModule } from "@angular/router";
import {
  DEFAULT_PORTAL_SETTINGS,
  getAlternatePublicPage,
  getPublicNavigation,
  getPublicPage,
  PublicLocale,
} from "../content/public-site";
import { BlogPostSummary, PlatformPublicResponse, PortalSettings } from "../core/models";
import { PortalApiService } from "../core/portal-api.service";
import { buildPageSeo } from "../services/seo-utils";
import { SeoService } from "../services/seo.service";
import { MarketingFrameComponent } from "../shared/marketing-frame.component";
import { MkSceneComponent } from "../shared/mk-scene.component";
import { CkIconComponent } from "../cockpit/shell/ck-icon.component";
import { mergeBlogPosts } from "../content/blog-articles";

@Component({
  selector: "app-blog-list-page",
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, MarketingFrameComponent, MkSceneComponent, CkIconComponent],
  template: `
    <app-marketing-frame
      [locale]="locale"
      [platform]="platform"
      [navigation]="navigation"
      [alternatePath]="alternatePage.path"
      [ctaLabel]="page.primaryCtaLabel"
      [ctaPath]="page.primaryCtaPath"
    >
      <section class="mk-hero" id="main-content">
        <div class="mk-wrap mk-hero__grid">
          <div class="mk-hero__copy">
            <nav class="mk-crumbs" aria-label="Breadcrumb">
              <a [routerLink]="es ? '/' : '/en'">{{ es ? "Inicio" : "Home" }}</a>
              <span aria-hidden="true">/</span>
              <span aria-current="page">Blog</span>
            </nav>
            <p class="mk-eyebrow"><span class="mk-live" aria-hidden="true"></span>{{ page.heroEyebrow }}</p>
            <h1 class="mk-h1">{{ page.heroTitle }}</h1>
            <p class="mk-lede">{{ page.heroCopy }}</p>
            <div class="mk-actions">
              <a class="mk-btn mk-btn--ink mk-btn--lg" href="#articles">{{ es ? "Leer artículos" : "Read articles" }} <ck-icon name="arrow" /></a>
              <a class="mk-btn mk-btn--glass mk-btn--lg" [routerLink]="page.primaryCtaPath">{{ page.primaryCtaLabel }}</a>
            </div>
          </div>
          <mk-scene kind="editorial" [locale]="locale" />
        </div>
      </section>

      <section class="mk-section" id="articles" aria-labelledby="articles-title">
        <div class="mk-wrap">
          <header class="mk-blog__bar">
            <div>
              <p class="mk-eyebrow">{{ es ? "Artículos" : "Articles" }}</p>
              <h2 class="mk-h2" id="articles-title">{{ es ? "Guías para poner un asistente en producción" : "Guides for putting an assistant into production" }}</h2>
            </div>
            <label class="mk-blog__search">
              <input
                class="ck-input"
                type="search"
                [attr.aria-label]="es ? 'Buscar artículos' : 'Search articles'"
                [(ngModel)]="searchQuery"
                (ngModelChange)="applyFilters()"
                [placeholder]="es ? 'Buscar' : 'Search'"
              />
            </label>
          </header>

          @if (categories.length > 1) {
            <div class="mk-blog__filters" role="group" [attr.aria-label]="es ? 'Filtrar por categoría' : 'Filter by category'">
              <button type="button" class="mk-filter" [class.is-active]="activeCategory === ''" [attr.aria-pressed]="activeCategory === ''" (click)="setCategory('')">{{ es ? "Todos" : "All" }} <span>{{ posts.length }}</span></button>
              @for (cat of categories; track cat) {
                <button type="button" class="mk-filter" [class.is-active]="activeCategory === cat" [attr.aria-pressed]="activeCategory === cat" (click)="setCategory(cat)">{{ cat }} <span>{{ countIn(cat) }}</span></button>
              }
            </div>
          }

          @if (featuredPost; as post) {
            <a class="mk-feature" [routerLink]="articlePath(post)">
              <div class="mk-cover mk-cover--lg" data-tone="0" aria-hidden="true">
                <span class="mk-cover__cat">{{ post.category || "Editorial" }}</span>
                <span class="mk-cover__lines"><i></i><i></i><i></i><i></i></span>
                <span class="mk-cover__n">01</span>
              </div>
              <div class="mk-feature__body">
                <span class="mk-chip">{{ es ? "Destacado" : "Featured" }}</span>
                <h3 class="mk-feature__title">{{ post.title }}</h3>
                <p class="mk-body">{{ post.summary }}</p>
                <p class="mk-entry__meta">{{ post.author }} · <time [attr.datetime]="post.publishedAt">{{ formatDate(post.publishedAt) }}</time></p>
                <span class="mk-post-card__more">{{ es ? "Leer artículo" : "Read article" }} <ck-icon name="arrow" /></span>
              </div>
            </a>
          }

          @if (listedPosts.length) {
            <div class="mk-entries">
              @for (post of listedPosts; track post.slug; let i = $index) {
                <a class="mk-entry" [routerLink]="articlePath(post)">
                  <div class="mk-cover" [attr.data-tone]="(i + 1) % 4" aria-hidden="true">
                    <span class="mk-cover__cat">{{ post.category || "Editorial" }}</span>
                    <span class="mk-cover__lines"><i></i><i></i><i></i></span>
                    <span class="mk-cover__n">{{ (i + 2).toString().padStart(2, "0") }}</span>
                  </div>
                  <h3 class="mk-h3">{{ post.title }}</h3>
                  <p>{{ post.summary }}</p>
                  <p class="mk-entry__meta">{{ post.author }} · <time [attr.datetime]="post.publishedAt">{{ formatDate(post.publishedAt) }}</time></p>
                </a>
              }
            </div>
          }

          @if (!featuredPost) {
            <div class="mk-blog__empty">
              <p>{{ es ? "No hay artículos que coincidan con tu búsqueda" : "No articles match your search" }}</p>
              <button type="button" class="mk-btn mk-btn--glass" (click)="clearFilters()">{{ es ? "Limpiar filtros" : "Clear filters" }}</button>
            </div>
          }
        </div>
      </section>

      <section class="mk-section">
        <div class="mk-wrap mk-statement">
          <div>
            <p class="mk-eyebrow">{{ es ? "Enfoque editorial" : "Editorial focus" }}</p>
            <h2 class="mk-h2">{{ page.leadInTitle }}</h2>
            <p class="mk-body">{{ page.leadInBody }}</p>
          </div>
          <ol class="mk-proofs">
            @for (section of page.sections; track section.id; let i = $index) {
              <li><span class="mk-proofs__n">{{ (i + 1).toString().padStart(2, "0") }}</span><p><strong>{{ section.title }}</strong> {{ section.intro }}</p></li>
            }
          </ol>
        </div>
      </section>

      <section class="mk-section mk-section--last">
        <div class="mk-wrap">
          <div class="mk-ink mk-cta">
            <div>
              <p class="mk-eyebrow mk-eyebrow--ink">{{ page.ctaPanel.eyebrow }}</p>
              <h2 class="mk-h2">{{ page.ctaPanel.title }}</h2>
              <p class="mk-body">{{ page.ctaPanel.body }}</p>
            </div>
            <div class="mk-actions">
              <a class="mk-btn mk-btn--paper mk-btn--lg" [routerLink]="page.ctaPanel.primaryPath">{{ page.ctaPanel.primaryLabel }} <ck-icon name="arrow" /></a>
              <a class="mk-btn mk-btn--ghost-ink mk-btn--lg" [routerLink]="page.ctaPanel.secondaryPath">{{ page.ctaPanel.secondaryLabel }}</a>
            </div>
          </div>
        </div>
      </section>
    </app-marketing-frame>
  `})
export class BlogListPageComponent implements OnInit {
  locale: PublicLocale = "es";
  page = getPublicPage("blog", "es");
  alternatePage = getAlternatePublicPage(this.page, "en");
  navigation = getPublicNavigation("es");
  platform: PortalSettings = DEFAULT_PORTAL_SETTINGS;
  publicData: PlatformPublicResponse | null = null;
  posts: BlogPostSummary[] = [];
  filteredPosts: BlogPostSummary[] = [];
  searchQuery = "";
  activeCategory = "";
  categories: string[] = [];

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: PortalApiService,
    private readonly seo: SeoService
  ) {}

  async ngOnInit(): Promise<void> {
    this.locale = this.route.snapshot.data["locale"] as PublicLocale;
    this.page = getPublicPage("blog", this.locale);
    this.alternatePage = getAlternatePublicPage(this.page, this.locale === "es" ? "en" : "es");
    this.navigation = getPublicNavigation(this.locale);

    try {
      this.publicData = await this.api.publicPlatform();
      this.platform = this.publicData.platform;
    } catch {
      this.platform = DEFAULT_PORTAL_SETTINGS;
    }

    this.seo.update(buildPageSeo(this.page, this.platform, this.platform.portalBaseUrl));

    let apiPosts: BlogPostSummary[] = [];
    try {
      apiPosts = (await this.api.publicBlog(this.locale, 24)).items;
    } catch {
      apiPosts = [];
    }
    this.posts = mergeBlogPosts(apiPosts, this.locale);
    this.filteredPosts = this.posts;
    this.categories = [...new Set(this.posts.map((p) => p.category).filter(Boolean))] as string[];
  }

  get es(): boolean {
    return this.locale === "es";
  }

  countIn(category: string): number {
    return this.posts.filter((post) => post.category === category).length;
  }

  formatDate(value: string | null): string {
    return value ? new Date(value).toLocaleDateString(this.es ? "es-ES" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "";
  }

  get featuredPost(): BlogPostSummary | null {
    return this.filteredPosts[0] ?? null;
  }

  get listedPosts(): BlogPostSummary[] {
    return this.filteredPosts.slice(1);
  }

  applyFilters(): void {
    const query = this.searchQuery.toLowerCase().trim();
    this.filteredPosts = this.posts.filter((post) => {
      const matchesCategory = !this.activeCategory || post.category === this.activeCategory;
      const matchesSearch =
        !query ||
        post.title.toLowerCase().includes(query) ||
        (post.summary || "").toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }

  setCategory(cat: string): void {
    this.activeCategory = cat;
    this.applyFilters();
  }

  clearFilters(): void {
    this.searchQuery = "";
    this.activeCategory = "";
    this.filteredPosts = this.posts;
  }

  articlePath(post: BlogPostSummary): string {
    return post.locale === "en" ? `/en/blog/${post.slug}` : `/blog/${post.slug}`;
  }
}

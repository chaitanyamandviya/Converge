import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, OnChanges, OnInit, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideCircleCheck, LucideExternalLink, LucideRefreshCw, LucideVideo } from '@lucide/angular';
import { V2ApiService, V2CategorySummary, V2CreatorSummary, V2InstagramReelPreview } from '../services/v2-api.service';
import { clearSharedReelQueue, readSharedReelItems, removeSharedReels, REEL_SHARE_QUEUE_KEY } from '../utils/reel-share-queue';

interface ReelReviewRow extends V2InstagramReelPreview {
  selected: boolean;
  displayName: string;
  selectedCreatorId?: string;
}

@Component({
  selector: 'app-bulk-reels-import',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideVideo, LucideCircleCheck, LucideExternalLink, LucideRefreshCw],
  styles: [`
    :host { display: block; font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .km-muted { color: var(--cv-ink-muted); }
    .km-border { border-color: var(--cv-border-soft); }
    .km-border-med { border-color: var(--cv-border-strong); }
    .km-row-btn { transition: background-color 140ms ease; }
    .km-row-btn:hover { background: var(--cv-hover-subtle); }
    .km-primary-btn { background: var(--cv-accent); color: var(--cv-on-accent); transition: background-color 140ms ease; }
    .km-primary-btn:hover:not(:disabled) { background: var(--cv-accent-hover); }
    .km-input { background: var(--cv-control); border-color: var(--cv-border-strong); color: var(--cv-ink); }
    .km-input:focus { outline: 2px solid color-mix(in srgb, var(--cv-accent) 32%, transparent); border-color: var(--cv-accent); }
    .km-fade { animation: kmFade 160ms cubic-bezier(0.22, 1, 0.36, 1); }
    @keyframes kmFade { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: translateY(0); } }
  `],
  template: `
    <main class="w-full max-w-[1120px] space-y-6 km-fade">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex items-start gap-3">
          <div class="mt-0.5 w-10 h-10 rounded-[9px] bg-cv-accent/10 text-cv-accent flex items-center justify-center shrink-0">
            <svg lucideVideo [size]="19" [strokeWidth]="1.8"></svg>
          </div>
          <div>
            <p class="text-[11px] font-semibold tracking-[0.12em] uppercase km-muted">Instagram · workspace tools</p>
            <h1 class="text-[22px] font-semibold tracking-[-0.025em] mt-1">Bulk import Reels</h1>
            <p class="text-[13px] km-muted mt-1 max-w-[650px] leading-relaxed">
              Add public Reels from different creators in one pass. Converge checks each link, fetches its available details, and matches the creator to your workspace.
            </p>
          </div>
        </div>
        @if (reviewRows().length) {
          <div class="inline-flex items-center gap-2 text-[12px] km-muted border km-border rounded-[7px] px-3 py-2">
            <span class="w-1.5 h-1.5 rounded-full bg-cv-accent"></span>
            {{ selectedCount() }} selected · {{ reviewRows().length }} reviewed
          </div>
        }
      </header>

      @if (successMessage()) {
        <div class="flex items-start gap-2.5 rounded-[8px] border border-cv-green/30 bg-cv-success-bg px-4 py-3 text-[13px]" role="status">
          <svg lucideCircleCheck [size]="17" class="text-cv-green shrink-0 mt-0.5"></svg>
          <span>{{ successMessage() }}</span>
        </div>
      }
      @if (errorMessage()) {
        <div class="rounded-[8px] border border-cv-danger-ink/25 bg-cv-danger-bg px-4 py-3 text-[13px] text-cv-danger-ink" role="alert">{{ errorMessage() }}</div>
      }
      @if (sharedQueue().length) {
        <div class="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-cv-accent/25 bg-cv-accent/5 px-4 py-3">
          <p class="text-[12px] text-cv-ink-muted"><span class="font-semibold text-cv-ink">{{ sharedQueue().length }} Reel link{{ sharedQueue().length === 1 ? '' : 's' }} shared from Instagram</span> · saved on this device until imported.</p>
          <button type="button" (click)="clearCapturedLinks()" class="text-[12px] font-medium text-cv-ink-muted hover:text-cv-ink underline underline-offset-2">Clear shared links</button>
        </div>
      }

      @if (!reviewing()) {
        <section class="rounded-[10px] border km-border bg-cv-card p-4 sm:p-6 space-y-5">
          <div class="flex items-center gap-2 text-[12px] font-medium">
            <span class="w-6 h-6 rounded-full bg-cv-accent text-cv-on-accent flex items-center justify-center text-[11px]">1</span>
            Paste Reel links
          </div>
          <div class="block space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label for="bulk-reel-source" class="text-[13px] font-medium">Instagram Reel links</label>
              <label class="h-8 px-3 rounded-[7px] border km-border-med text-[12px] font-medium cursor-pointer km-row-btn inline-flex items-center">
                Upload CSV or text file
                <input type="file" accept=".csv,.txt,text/csv,text/plain" (change)="readFile($event)" class="sr-only" />
              </label>
            </div>
            <textarea id="bulk-reel-source" [(ngModel)]="sourceText" rows="8" maxlength="30000"
              placeholder="https://www.instagram.com/reel/SHORTCODE/&#10;https://www.instagram.com/reel/ANOTHER/, @creatorhandle"
              class="w-full min-h-[190px] resize-y rounded-[8px] border km-input px-3.5 py-3 text-[13px] leading-6 font-mono"
              aria-describedby="reel-format-help"></textarea>
            <span id="reel-format-help" class="block text-[12px] km-muted leading-relaxed">
              Share Reels directly from Instagram or paste one public link per line. Instagram may share only a Reel code; you can still save it under a placeholder creator, then add the public @handle later to fetch details and metrics. Add a handle after a comma or tab to resolve it immediately. CSV columns: Reel URL, Instagram handle.
            </span>
          </div>

          <div class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)] sm:items-end">
            <label class="block space-y-2">
              <span class="text-[13px] font-medium">Category for creators not in your workspace</span>
              <select [(ngModel)]="categoryId" class="w-full h-10 rounded-[8px] border km-input px-3 text-[13px]">
                <option value="">Choose when needed</option>
                @for (category of activeCategories; track category.id) {
                  <option [value]="category.id">{{ category.name }}</option>
                }
              </select>
              <span class="block text-[11.5px] km-muted">Existing creators keep their current category.</span>
            </label>
            <div class="rounded-[8px] bg-cv-control/70 px-3.5 py-3 text-[12px] km-muted leading-relaxed">
              Up to 50 links per review. Private accounts and Reels outside Meta’s Business Discovery access will be flagged individually.
            </div>
          </div>

          @if (!activeCategories.length) {
            <p class="text-[12px] text-cv-danger-ink">Create an active category first if this import may include new creators.</p>
          }
          <div class="flex flex-wrap items-center justify-between gap-3 pt-1 border-t km-border">
            <span class="text-[12px] km-muted">Only public Instagram Reel links are supported in this importer.</span>
            <button type="button" (click)="preview()" [disabled]="loadingPreview() || !sourceText.trim()"
              class="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[7px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
              @if (loadingPreview()) { <svg lucideRefreshCw [size]="15" class="animate-spin"></svg> }
              {{ loadingPreview() ? 'Checking links…' : 'Check links' }}
            </button>
          </div>
        </section>
      } @else {
        <section class="rounded-[10px] border km-border bg-cv-card overflow-hidden">
          <div class="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b km-border">
            <div>
              <div class="flex items-center gap-2 text-[13px] font-medium">
                <span class="w-6 h-6 rounded-full bg-cv-accent text-cv-on-accent flex items-center justify-center text-[11px]">2</span>
                Review details
              </div>
              <p class="text-[12px] km-muted mt-1 ml-8">{{ validCount() }} ready · {{ errorCount() }} need attention · {{ alreadyTrackedCount() }} already tracked</p>
            </div>
            <button type="button" (click)="backToLinks()" class="h-8 px-3 rounded-[7px] border km-border-med text-[12px] cursor-pointer km-row-btn">Edit links</button>
          </div>

          <div class="divide-y km-border">
            @for (row of reviewRows(); track row.index) {
              <article class="grid grid-cols-[auto_minmax(0,1fr)] gap-3.5 sm:gap-4 px-4 sm:px-5 py-4"
                [class.opacity-60]="!row.valid || row.alreadyTracked">
                <div class="pt-0.5">
                  <input type="checkbox" [checked]="row.selected" [disabled]="!row.valid || row.alreadyTracked || saving()"
                    (change)="setSelected(row.index, $any($event.target).checked)"
                    class="w-4 h-4 accent-cv-accent cursor-pointer disabled:cursor-not-allowed" [attr.aria-label]="'Select Reel ' + (row.index + 1)" />
                </div>
                <div class="min-w-0 space-y-3">
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <h2 class="text-[13px] font-semibold truncate">{{ row.title || (row.valid ? 'Instagram Reel' : 'Could not resolve link') }}</h2>
                        @if (row.alreadyTracked) {
                          <span class="rounded-full px-2 py-0.5 text-[10.5px] font-medium bg-cv-control km-muted">Already tracked</span>
                        } @else if (row.valid && row.requiresCreatorMatch) {
                          <span class="rounded-full px-2 py-0.5 text-[10.5px] font-medium bg-cv-accent/10 text-cv-accent">Creator details pending</span>
                        } @else if (row.valid) {
                          <span class="rounded-full px-2 py-0.5 text-[10.5px] font-medium bg-cv-success-bg text-cv-green">Ready</span>
                        } @else {
                          <span class="rounded-full px-2 py-0.5 text-[10.5px] font-medium bg-cv-danger-bg text-cv-danger-ink">Needs attention</span>
                        }
                      </div>
                      <a [href]="row.url" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 mt-1 text-[11.5px] text-cv-accent hover:underline break-all">
                        {{ row.url }} <svg lucideExternalLink [size]="12"></svg>
                      </a>
                    </div>
                    @if (row.thumbnailUrl) {
                      <img [src]="row.thumbnailUrl" [alt]="'Instagram Reel by @' + row.handle" loading="lazy"
                        referrerpolicy="no-referrer" class="w-[76px] h-[76px] rounded-[7px] object-cover border km-border shrink-0" />
                    }
                  </div>

                  @if (row.valid) {
                    @if (row.requiresCreatorMatch) {
                      <div class="rounded-[8px] border km-border bg-cv-control/55 px-3.5 py-3 text-[12px] km-muted leading-relaxed">
                        {{ row.error || 'Instagram did not include the Reel owner. You can save this link now; metrics will start after the creator’s public Instagram handle is added.' }}
                      </div>
                    }
                    @if (row.caption) { <p class="text-[12px] km-muted leading-relaxed line-clamp-2">{{ row.caption }}</p> }
                    <div class="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] km-muted">
                      @if (row.handle) { <span class="font-medium text-cv-ink">@{{ row.handle }}</span> }
                      @if (row.profileName) { <span>{{ row.profileName }}</span> }
                      @if (row.publishedAt) { <span>{{ row.publishedAt | date:'mediumDate' }}</span> }
                      @if (row.viewsCount !== null && row.viewsCount !== undefined) { <span>{{ row.viewsCount | number }} views</span> }
                      @if (row.likesCount !== null && row.likesCount !== undefined) { <span>{{ row.likesCount | number }} likes</span> }
                      @if (row.commentsCount !== null && row.commentsCount !== undefined) { <span>{{ row.commentsCount | number }} comments</span> }
                      @if (row.followersCount !== null && row.followersCount !== undefined) { <span>{{ row.followersCount | number }} followers</span> }
                    </div>

                    @if (row.requiresCreatorMatch) {
                      <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end rounded-[8px] bg-cv-control/60 p-3">
                        <label class="block space-y-1.5">
                          <span class="text-[11.5px] font-medium">Use a creator already in this workspace (optional)</span>
                          <select [ngModel]="row.selectedCreatorId || row.creatorId || ''" (ngModelChange)="setResolutionCreator(row.index, $event)"
                            class="w-full h-9 rounded-[7px] border km-input px-2.5 text-[12px]" [disabled]="loadingPreview() || saving()">
                            <option value="">Save under a placeholder creator</option>
                            @for (creator of creators; track creator.id) {
                              <option [value]="creator.id">{{ creator.displayName }}{{ creator.categoryName ? ' · ' + creator.categoryName : '' }}</option>
                            }
                          </select>
                          <span class="block text-[11px] km-muted">If that creator has an Instagram handle saved, Converge will try to fetch this Reel now.</span>
                        </label>
                        @if (!row.creatorId) {
                          <label class="block space-y-1.5 sm:col-span-2">
                            <span class="text-[11.5px] font-medium">Placeholder creator name</span>
                            <input type="text" [ngModel]="row.displayName" (ngModelChange)="setDisplayName(row.index, $event)" maxlength="160"
                              class="w-full h-9 rounded-[7px] border km-input px-2.5 text-[12px]" [disabled]="saving()" />
                          </label>
                        }
                        @if (row.selectedCreatorId || row.creatorId) {
                          <button type="button" (click)="retryWithCreator(row)" [disabled]="loadingPreview() || saving()"
                            class="h-9 px-3 rounded-[7px] text-[12px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">Check creator</button>
                        }
                      </div>
                    } @else {
                    <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(220px,0.8fr)] sm:items-end pt-1">
                      <label class="block space-y-1.5">
                        <span class="text-[11.5px] font-medium">Creator record</span>
                        <select [ngModel]="row.creatorId || ''" (ngModelChange)="setCreator(row.index, $event)"
                          class="w-full h-9 rounded-[7px] border km-input px-2.5 text-[12px]" [disabled]="saving()">
                          <option value="">Create a new creator for @{{ row.handle }}</option>
                          @for (creator of creators; track creator.id) {
                            <option [value]="creator.id">{{ creator.displayName }}{{ creator.categoryName ? ' · ' + creator.categoryName : '' }}</option>
                          }
                        </select>
                      </label>
                      @if (!row.creatorId) {
                        <label class="block space-y-1.5">
                          <span class="text-[11.5px] font-medium">New creator name</span>
                          <input type="text" [ngModel]="row.displayName" (ngModelChange)="setDisplayName(row.index, $event)" maxlength="160"
                            class="w-full h-9 rounded-[7px] border km-input px-2.5 text-[12px]" [disabled]="saving()" />
                        </label>
                      }
                    </div>
                    }
                  } @else {
                    <p class="text-[12px] text-cv-danger-ink">{{ row.error }}</p>
                    @if (row.requiresCreatorMatch) {
                      <div class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end rounded-[8px] bg-cv-control/60 p-3">
                        <label class="block space-y-1.5">
                          <span class="text-[11.5px] font-medium">Match to an existing creator</span>
                          <select [ngModel]="row.selectedCreatorId || ''" (ngModelChange)="setResolutionCreator(row.index, $event)"
                            class="w-full h-9 rounded-[7px] border km-input px-2.5 text-[12px]" [disabled]="loadingPreview() || saving()">
                            <option value="">Choose a creator</option>
                            @for (creator of creators; track creator.id) {
                              <option [value]="creator.id">{{ creator.displayName }}{{ creator.categoryName ? ' · ' + creator.categoryName : '' }}</option>
                            }
                          </select>
                          <span class="block text-[11px] km-muted">This uses the Instagram handle already saved on that creator.</span>
                        </label>
                        <button type="button" (click)="retryWithCreator(row)" [disabled]="!row.selectedCreatorId || loadingPreview() || saving()"
                          class="h-9 px-3 rounded-[7px] text-[12px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
                          {{ loadingPreview() ? 'Checking…' : 'Retry lookup' }}
                        </button>
                      </div>
                    }
                  }
                </div>
              </article>
            }
          </div>

          <footer class="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 border-t km-border bg-cv-control/30">
            <p class="text-[11.5px] km-muted max-w-[550px]">New creator records are created only when you import. Placeholder creators can be linked to a public Instagram handle later to start metric updates.</p>
            <button type="button" (click)="importSelected()" [disabled]="saving() || !selectedCount() || (hasNewCreators() && !categoryId)"
              class="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[7px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
              @if (saving()) { <svg lucideRefreshCw [size]="15" class="animate-spin"></svg> }
              {{ saving() ? 'Importing…' : 'Import ' + selectedCount() + ' Reel' + (selectedCount() === 1 ? '' : 's') }}
            </button>
          </footer>
          @if (hasNewCreators() && !categoryId) {
            <p class="px-5 pb-4 text-[12px] text-cv-danger-ink">Choose a category in step 1 before importing new creators or placeholders.</p>
          }
        </section>
      }
    </main>
  `
})
export class BulkReelsImportComponent implements OnInit, OnChanges {
  @Input() workspaceId = '';
  @Input() activeCategories: V2CategorySummary[] = [];
  @Input() creators: V2CreatorSummary[] = [];
  @Output() imported = new EventEmitter<void>();

  readonly reviewRows = signal<ReelReviewRow[]>([]);
  readonly sharedQueue = signal<string[]>([]);
  readonly loadingPreview = signal(false);
  readonly saving = signal(false);
  readonly reviewing = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly selectedCount = signal(0);
  readonly validCount = signal(0);
  readonly errorCount = signal(0);
  readonly alreadyTrackedCount = signal(0);
  readonly hasNewCreators = signal(false);
  sourceText = '';
  categoryId = '';

  constructor(private readonly api: V2ApiService) {}

  ngOnInit(): void {
    this.categoryId = this.activeCategories[0]?.id || '';
    this.mergeCapturedReels();
  }

  ngOnChanges(): void {
    if (!this.categoryId && this.activeCategories.length) this.categoryId = this.activeCategories[0].id;
  }

  @HostListener('window:storage', ['$event'])
  handleSharedQueueStorage(event: StorageEvent): void {
    if (event.key === REEL_SHARE_QUEUE_KEY || event.key === null) this.mergeCapturedReels();
  }

  private mergeCapturedReels(): void {
    const capturedItems = readSharedReelItems();
    const captured = capturedItems.map(item => item.url);
    this.sharedQueue.set(captured);
    if (!captured.length) return;
    const currentLines = this.sourceText.trim() ? this.sourceText.trim().split(/\r?\n/) : [];
    const currentKeys = new Set(currentLines.map(line => this.normalizedUrlKey(line.split(/[\t,|]/)[0])));
    const newItems = capturedItems.filter(item => !currentKeys.has(this.normalizedUrlKey(item.url)));
    if (!newItems.length) return;
    const capturedLines = newItems.map(item => item.handle ? `${item.url}\t@${item.handle}` : item.url);
    this.sourceText = [...currentLines, ...capturedLines].join('\n');
    const withCreator = capturedItems.filter(item => item.handle).length;
    const newCount = newItems.length;
    this.successMessage.set(withCreator
      ? `${newCount} new Reel link${newCount === 1 ? '' : 's'} received. Creator details came through for ${withCreator}; check the links to continue.`
      : `${newCount} new Reel link${newCount === 1 ? '' : 's'} received. Shortcode-only links can be saved under placeholders; add creator handles later to start metrics.`);
  }

  preview(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
    const parsed = this.parseSource(this.sourceText);
    if (!parsed.length) {
      this.errorMessage.set('Paste at least one public Instagram Reel URL.');
      return;
    }
    if (parsed.length > 50) {
      this.errorMessage.set('Review up to 50 links at a time. Remove some rows and try again.');
      return;
    }
    this.loadingPreview.set(true);
    this.api.previewInstagramReels(this.workspaceId, parsed).subscribe({
      next: result => {
        const rows = result.map(row => ({
          ...row,
          selected: row.valid && !row.alreadyTracked,
          selectedCreatorId: row.creatorId || undefined,
          displayName: row.creatorName || row.profileName || (row.handle ? this.titleCaseHandle(row.handle) : this.placeholderCreatorName(row.url))
        }));
        this.reviewRows.set(rows);
        this.reviewing.set(true);
        this.loadingPreview.set(false);
        this.recount();
      },
      error: err => {
        this.loadingPreview.set(false);
        this.errorMessage.set(this.apiError(err, 'Could not check these Reel links.'));
      }
    });
  }

  readFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 200_000) {
      this.errorMessage.set('Keep the import file below 200 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.sourceText = String(reader.result || '');
      this.errorMessage.set('');
      this.successMessage.set(`${file.name} loaded. Review the links before importing.`);
      this.reviewRows.set([]);
      this.reviewing.set(false);
    };
    reader.onerror = () => this.errorMessage.set('Could not read this file. Use a UTF-8 CSV or text file.');
    reader.readAsText(file);
  }

  backToLinks(): void {
    this.reviewing.set(false);
    this.errorMessage.set('');
  }

  clearCapturedLinks(): void {
    const captured = this.sharedQueue();
    clearSharedReelQueue();
    const keys = new Set(captured.map(url => this.normalizedUrlKey(url)));
    this.sourceText = this.sourceText.split(/\r?\n/)
      .filter(line => !keys.has(this.normalizedUrlKey(line.split(/[\t,|]/)[0])))
      .join('\n');
    this.sharedQueue.set([]);
  }

  setSelected(index: number, selected: boolean): void {
    this.reviewRows.update(rows => rows.map(row => row.index === index ? { ...row, selected } : row));
    this.recount();
  }

  setResolutionCreator(index: number, creatorId: string): void {
    const creator = this.creators.find(item => item.id === creatorId);
    this.reviewRows.update(rows => rows.map(row => row.index === index ? {
      ...row,
      selectedCreatorId: creator?.id,
      creatorId: creator?.id || null,
      creatorName: creator?.displayName || null,
      displayName: creator?.displayName || this.placeholderCreatorName(row.url)
    } : row));
    this.recount();
  }

  retryWithCreator(row: ReelReviewRow): void {
    const creatorId = row.selectedCreatorId || row.creatorId;
    if (!creatorId || this.loadingPreview()) return;
    this.errorMessage.set('');
    this.loadingPreview.set(true);
    this.api.previewInstagramReels(this.workspaceId, [{ url: row.url, creatorId }]).subscribe({
      next: result => {
        const resolved = result[0];
        this.reviewRows.update(rows => rows.map(current => current.index === row.index
          ? {
              ...current,
              ...resolved,
              index: current.index,
              selected: !!resolved?.valid && !resolved?.alreadyTracked,
              selectedCreatorId: current.selectedCreatorId || creatorId,
              displayName: resolved?.creatorName || resolved?.profileName || (resolved?.handle ? this.titleCaseHandle(resolved.handle) : current.displayName)
            }
          : current));
        this.loadingPreview.set(false);
        this.recount();
      },
      error: err => {
        this.loadingPreview.set(false);
        this.errorMessage.set(this.apiError(err, 'Could not check this Reel with the selected creator.'));
      }
    });
  }

  setCreator(index: number, creatorId: string): void {
    const creator = this.creators.find(item => item.id === creatorId);
    this.reviewRows.update(rows => rows.map(row => row.index === index
      ? { ...row, creatorId: creator?.id || null, creatorName: creator?.displayName || null,
          displayName: creator?.displayName || row.profileName || (row.handle ? this.titleCaseHandle(row.handle) : '') }
      : row));
    this.recount();
  }

  setDisplayName(index: number, displayName: string): void {
    this.reviewRows.update(rows => rows.map(row => row.index === index ? { ...row, displayName } : row));
  }

  importSelected(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
    const chosen = this.reviewRows().filter(row => row.selected && row.valid && !row.alreadyTracked);
    if (!chosen.length) return;
    if (chosen.some(row => !row.creatorId && !row.selectedCreatorId) && !this.categoryId) {
      this.errorMessage.set('Choose a category for creators who are new to your workspace.');
      return;
    }
    this.saving.set(true);
    this.api.importInstagramReels(this.workspaceId, {
      categoryId: this.categoryId || null,
      items: chosen.map(row => ({
        url: row.url,
        handle: row.handle || '',
        title: row.title || 'Instagram Reel',
        displayName: row.displayName,
        creatorId: row.creatorId || row.selectedCreatorId || null,
        allowUnverified: !!row.requiresCreatorMatch && !row.handle
      }))
    }).subscribe({
      next: result => {
        this.saving.set(false);
        const count = result.created?.length || chosen.length;
        const creatorsCreated = result.creatorsCreated || 0;
        const pendingIdentityCount = chosen.filter(row => {
          if (!row.requiresCreatorMatch || row.handle) return false;
          const creatorId = row.creatorId || row.selectedCreatorId;
          const creator = this.creators.find(item => item.id === creatorId);
          return !creator?.socialAccounts?.some(account => account.platform === 'INSTAGRAM');
        }).length;
        this.successMessage.set(`${count} Reel${count === 1 ? '' : 's'} imported${creatorsCreated ? ` · ${creatorsCreated} creator record${creatorsCreated === 1 ? '' : 's'} added` : ''}.${pendingIdentityCount ? ` ${pendingIdentityCount} will begin metric updates after an Instagram handle is added.` : ' Metric refresh is queued.'}`);
        this.reviewRows.update(rows => rows.map(row => row.selected ? { ...row, selected: false, alreadyTracked: true } : row));
        this.sharedQueue.set(removeSharedReels(chosen.map(row => row.url)));
        this.recount();
        this.imported.emit();
      },
      error: err => {
        this.saving.set(false);
        this.errorMessage.set(this.apiError(err, 'Could not import these Reels. No items were added.'));
      }
    });
  }

  private parseSource(source: string): { url: string; handle?: string }[] {
    const seen = new Set<string>();
    const lines = source.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const parsed: { url: string; handle?: string }[] = [];
    for (const line of lines) {
      if (/^(url|reel\s*url|link)(\s*[,\t|]|$)/i.test(line)) continue;
      const fields = line.split(/\t|\s*\|\s*|\s*,\s*/);
      let url = (fields[0] || '').trim().replace(/^['"]|['"]$/g, '');
      let handle = (fields[1] || '').trim().replace(/^['"]|['"]$/g, '').replace(/^@+/, '');
      if (!url && /^https?:\/\//i.test(line)) url = line;
      const key = url.toLowerCase().replace(/[?#].*$/, '').replace(/\/$/, '');
      if (!url || seen.has(key)) continue;
      seen.add(key);
      parsed.push({ url, ...(handle ? { handle } : {}) });
    }
    return parsed;
  }

  private recount(): void {
    const rows = this.reviewRows();
    this.selectedCount.set(rows.filter(row => row.selected && row.valid && !row.alreadyTracked).length);
    this.validCount.set(rows.filter(row => row.valid && !row.alreadyTracked).length);
    this.errorCount.set(rows.filter(row => !row.valid).length);
    this.alreadyTrackedCount.set(rows.filter(row => row.alreadyTracked).length);
    this.hasNewCreators.set(rows.some(row => row.selected && row.valid && !row.alreadyTracked && !row.creatorId && !row.selectedCreatorId));
  }

  private titleCaseHandle(handle: string): string {
    return handle.replace(/[._]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
  }

  private placeholderCreatorName(url: string): string {
    const shortcode = url.match(/\/(?:reel|reels)\/([^/?#]+)/i)?.[1];
    return shortcode ? `Creator to identify · ${shortcode}` : 'Creator to identify';
  }

  private normalizedUrlKey(rawUrl: string): string {
    return (rawUrl || '').trim().toLowerCase().replace(/[?#].*$/, '').replace(/\/$/, '');
  }

  private apiError(err: any, fallback: string): string {
    return err?.error?.message || err?.error?.error || err?.message || fallback;
  }
}

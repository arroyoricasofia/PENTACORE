import { CommonModule, DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { EditorModule } from 'primeng/editor';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { FloatLabelModule } from 'primeng/floatlabel';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import {
  ReturnPolicyListModal,
} from '../return-policy-list-modal/return-policy-list-modal';
import { ReturnPolicyApiService } from '../../services/return-policy-api';
import { ReturnPolicy } from '@pentacore/models';

interface Subcategory {
  id: string;
  name: string;
  productCount: number;
  status: 'Active' | 'Inactive';
}

interface Variation {
  id: string;
  name: string;
  unit: string;
  values: string[];
}

interface CategoryDetail {
  id: string;
  name: string;
  mainCategory?: string;
  createdDate: Date;
  lastModified: Date;
  subcategories: Subcategory[];
  variations: Variation[];
  returnPolicyName?: string;
  returnPolicy: string;
}

@Component({
  selector: 'app-category-details-page',
  imports: [
    ButtonModule,
    CommonModule,
    DatePipe,
    TagModule,
    TooltipModule,
    SkeletonModule,
    EditorModule,
    FormsModule,
    InputTextModule,
    FloatLabelModule,
    ReturnPolicyListModal,
  ],
  providers: [MessageService],
  templateUrl: './category-details-page.html',
  styleUrl: './category-details-page.scss',
})
export class CategoryDetailsPage implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);
  private returnPolicyApi = inject(ReturnPolicyApiService);
  private messageService = inject(MessageService);

  isLoading = true;
  skeletonItems = Array(3); // 3 placeholder rows per section

  showReturnPolicyDialog = false;
  returnPolicies: ReturnPolicy[] = [];

  navigateToCategories() {
    this.router.navigate(['/category']);
  }

  categoryId: string | null = null;
  isSubcategory = false;

  category: CategoryDetail = {
    id: '1',
    name: 'Marine Plywood',
    createdDate: new Date(),
    lastModified: new Date(),
    subcategories: [
      { id: 's1', name: 'Plain Colors', productCount: 10, status: 'Active' },
      { id: 's2', name: 'Woodgrains', productCount: 10, status: 'Inactive' },
    ],
    variations: [
      { id: 'v1', name: 'Size', unit: 'feet (ft)', values: ['4" x 8"'] },
      { id: 'v2', name: 'Thickness', unit: 'Millimeters (mm)', values: ['8 mm', '12 mm', '16 mm'] },
    ],
    returnPolicy: '',
  };

  ngOnInit(): void {
    this.categoryId = this.route.snapshot.queryParamMap.get('id');
    this.isSubcategory = this.route.snapshot.queryParamMap.get('type') === 'sub';

    this.loadCategory();
  }

  private loadCategory(): void {
    this.isLoading = true;

    // Replace this timeout with your actual API call.
    // Set isLoading = false once the data is ready.
    setTimeout(() => {
      if (this.isSubcategory) {
        this.category = {
          id: 's1',
          name: 'Woodgrains',
          mainCategory: 'Marine Plywood',
          createdDate: new Date(),
          lastModified: new Date(),
          subcategories: [],
          variations: [],
          returnPolicy: '',
        };
      }
      // TODO: fetch real category by this.categoryId

      this.isLoading = false;
      this.cdr.detectChanges();
    }, 1500);
  }

  onEditBasicInfo(): void {
    this.router.navigate(['/category/create'], {
      queryParams: { id: this.categoryId, mode: 'edit' },
    });
  }

  onAddSubcategory(): void {
    this.router.navigate(['/category/create'], {
      queryParams: { parentId: this.categoryId },
    });
  }

  onAddVariation(): void {
    this.router.navigate(['/category/create'], {
      queryParams: { id: this.categoryId, mode: 'edit' },
    });
  }

  onEditSubcategory(sub: Subcategory): void {
    this.router.navigate(['/category/create'], {
      queryParams: { id: sub.id, mode: 'edit' },
    });
  }

  onViewSubcategory(sub: Subcategory): void {
    this.router.navigate(['/category/details'], {
      queryParams: { id: sub.id, type: 'sub' },
    });
  }

  onDeleteSubcategory(sub: Subcategory): void {
    console.log('Delete subcategory:', sub.id);
  }

  onEditVariation(variation: Variation): void {
    this.router.navigate(['/category/create'], {
      queryParams: { id: variation.id, mode: 'edit' },
    });
  }

  onDeleteVariation(variation: Variation): void {
    console.log('Delete variation:', variation.id);
  }

  loadReturnPolicies(): void {
    this.returnPolicyApi.getAll().subscribe({
      next: (policies: ReturnPolicy[]) => {
        this.returnPolicies = policies;
      },
      error: (err: unknown) => {
        console.error('Failed to load return policies', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load return policies',
        });
      },
    });
  }

  openReturnPolicyDialog(): void {
    if (this.returnPolicies.length === 0) {
      this.loadReturnPolicies();
    }
    this.showReturnPolicyDialog = true;
  }

  onPolicySelected(policy: ReturnPolicy): void {
    this.category.returnPolicyName = policy.name;
    this.category.returnPolicy = policy.content;
    this.saveReturnPolicy();
  }

  clearSelectedPolicy(): void {
    this.category.returnPolicyName = '';
    this.category.returnPolicy = '';
    this.saveReturnPolicy();
  }

  onPolicyContentChange(_event: unknown): void {
    // Optionally auto-save or debounce saving changes typed in the editor
  }

  private saveReturnPolicy(): void {
    console.log('Saving return policy to API for category', this.categoryId, ':', this.category.returnPolicyName);
    // TODO: Connect to backend service to update category return policy
  }

  getStatusStyle(status: string): Record<string, string> {
    const base = {
      fontSize: '0.72rem',
      padding: '0.2rem 0.65rem',
      borderRadius: '1rem',
      fontWeight: '500',
      border: 'none',
    };
    switch (status) {
      case 'Active':
        return { ...base, backgroundColor: '#cbffde', color: '#15845d' };
      case 'Inactive':
        return { ...base, backgroundColor: '#d8d9dc', color: '#374151' };
      default:
        return base;
    }
  }
}

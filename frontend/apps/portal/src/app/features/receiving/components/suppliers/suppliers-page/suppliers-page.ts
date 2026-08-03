// import { Title } from '@angular/platform-browser';
// import { Component, inject, OnInit } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { FormsModule } from '@angular/forms';
// import { Router } from '@angular/router';
// import { ButtonModule } from 'primeng/button';
// import { InputGroupModule } from 'primeng/inputgroup';
// import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
// import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
// import { TableModule } from 'primeng/table';
// import { ActivatedRoute } from '@angular/router';
// import { MessageService } from 'primeng/api';
// import { ToastModule } from 'primeng/toast';
// import { SupplierApiService } from '../../../../suppliers/services/supplier-api';
// import { Supplier } from '@pentacore/models';
// import { finalize } from 'rxjs';
//
// @Component({
//   selector: 'app-suppliers-page',
//   imports: [
//     CommonModule,
//     FormsModule,
//     ButtonModule,
//     InputGroupModule,
//     InputGroupAddonModule,
//     ToastModule,
//     AutoCompleteModule,
//     TableModule,
//   ],
//   providers: [MessageService],
//   templateUrl: './suppliers-page.html',
//   styleUrl: './suppliers-page.scss',
// })
// export class SuppliersPage implements OnInit {
//   private titleService = inject(Title);
//
//   private router = inject(Router);
//   private messageService = inject(MessageService);
//   private route = inject(ActivatedRoute);
//   private supplierApi = inject(SupplierApiService);
//
//   searchQuery = '';
//   searchSuggestions: string[] = [];
//
//   suppliers: Supplier[] = [];
//   filteredSuppliers: Supplier[] = [];
//   loading = false;
//
//   ngOnInit(): void {
//     this.titleService.setTitle(`Suppliers | ${this.brandThemeService.companyName()}`);
//     this.loadSuppliers();
//
//     const toast = this.route.snapshot.queryParamMap.get('toast');
//     if (toast) {
//       const messages: Record<string, { severity: string; summary: string; detail: string }> = {
//         created: {
//           severity: 'success',
//           summary: 'Supplier Created',
//           detail: 'New supplier has been successfully added.',
//         },
//         updated: {
//           severity: 'success',
//           summary: 'Supplier Updated',
//           detail: 'Supplier details have been successfully updated.',
//         },
//       };
//
//       const msg = messages[toast];
//       if (msg) {
//         setTimeout(() => this.messageService.add({ ...msg, life: 4000 }));
//       }
//       this.router.navigate([], { replaceUrl: true });
//     }
//   }
//
//   /**
//    * Loads all suppliers from the API.
//    *
//    * The `supplierApi.getAll()` response includes `{ suppliers, meta }` where `meta`
//    * contains server-side pagination data (total, currentPage, etc.). However,
//    * `meta` is intentionally unused here because:
//    *
//    *  1. `SuppliersIndexRequestSchemaRaw` (packages/validators/src/supplier/
//    *     suppliers_index_request.validator.ts) does not support a `query`/`search`
//    *     parameter, so search filtering must be done client-side.
//    *  2. Client-side search filtering requires all suppliers in memory, making
//    *     server-side pagination incompatible with the current search UX.
//    *  3. The `p-table` component handles client-side pagination over `filteredSuppliers`.
//    *
//    * TODO: Once the backend adds search support to the suppliers index endpoint,
//    * switch to server-side pagination using `meta.total` and pass `page` params.
//    */
//   loadSuppliers(): void {
//     this.loading = true;
//     this.supplierApi.getAll()
//       .pipe(finalize(() => (this.loading = false)))
//       .subscribe((response) => {
//         this.suppliers = response.suppliers;
//         this.filteredSuppliers = [...this.suppliers];
//       });
//   }
//
//   /**
//    * Builds autocomplete suggestions from local Supplier DTO data.
//    *
//    * Backend limitation: `SuppliersIndexRequestSchemaRaw`
//    * (packages/validators/src/supplier/suppliers_index_request.validator.ts)
//    * only accepts `page` and `include_deleted` — no `search`/`query` parameter.
//    * Autocomplete suggestions are derived client-side from the already-fetched
//    * supplier list. All accessed fields (`name`, `email`, `phoneNumber`) are
//    * valid Supplier DTO properties (packages/models/src/Dtos/supplier/supplier.dto.ts).
//    *
//    * TODO: Once the backend adds a `query` parameter to SuppliersIndexRequestSchemaRaw,
//    * replace this with a server-side search call.
//    */
//   onSearch(event: AutoCompleteCompleteEvent): void {
//     const q = event.query.toLowerCase();
//     const matches = new Set<string>();
//     this.suppliers.forEach((s) => {
//       if (s.name.toLowerCase().includes(q)) matches.add(s.name);
//       if (s.email?.toLowerCase().includes(q)) matches.add(s.email);
//       if (s.phoneNumber?.toLowerCase().includes(q)) matches.add(s.phoneNumber);
//     });
//     this.searchSuggestions = Array.from(matches);
//     this.searchQuery = event.query;
//     this.applyFilters();
//   }
//
//   /**
//    * Temporary client-side search filter.
//    *
//    * Backend limitation: `SuppliersIndexRequestSchemaRaw`
//    * (packages/validators/src/supplier/suppliers_index_request.validator.ts)
//    * only accepts `page` and `include_deleted` — no `search`/`query` parameter
//    * is exposed. This client-side filtering is a workaround until the backend
//    * adds search support to the suppliers index endpoint.
//    *
//    * All filtered fields (`name`, `email`, `phoneNumber`) are valid properties
//    * of the `Supplier` DTO (packages/models/src/Dtos/supplier/supplier.dto.ts).
//    * No business logic is applied — this is a simple string-includes match for
//    * display purposes.
//    *
//    * TODO: Replace with server-side filtering once `SuppliersIndexRequestSchemaRaw`
//    * supports a `query` parameter.
//    */
//   applyFilters(): void {
//     const q = (typeof this.searchQuery === 'string' ? this.searchQuery : '').toLowerCase();
//     if (!q.trim()) {
//       this.filteredSuppliers = [...this.suppliers];
//       return;
//     }
//     this.filteredSuppliers = this.suppliers.filter(
//       (s) =>
//         s.name.toLowerCase().includes(q) ||
//         s.email?.toLowerCase().includes(q) ||
//         s.phoneNumber?.toLowerCase().includes(q),
//     );
//   }
//
//   onSearchClear(): void {
//     this.searchQuery = '';
//     this.filteredSuppliers = [...this.suppliers];
//   }
//
//   onCreateNewSource(): void {
//     this.router.navigate(['/receiving/suppliers/create']);
//   }
//
//   onEditSupplier(supplier: Supplier): void {
//     this.router.navigate(['/receiving/suppliers/create'], {
//       queryParams: { id: supplier.id, mode: 'edit' },
//     });
//   }
//
//   navigateToReceive(): void {
//     this.router.navigate(['/receiving']);
//   }
// }

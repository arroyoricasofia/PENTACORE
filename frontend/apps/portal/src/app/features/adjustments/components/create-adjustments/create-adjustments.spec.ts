import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateAdjustments } from './create-adjustments';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Title } from '@angular/platform-browser';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { AdjustmentApiService } from '../../services/adjustment-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { of } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('CreateAdjustments', () => {
  let component: CreateAdjustments;
  let fixture: ComponentFixture<CreateAdjustments>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateAdjustments],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        Title,
        { provide: AdjustmentApiService, useValue: { create: () => of({}) } },
        { provide: WarehouseApiService, useValue: { getAll: () => of([]) } },
        ConfirmationService,
        MessageService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateAdjustments);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

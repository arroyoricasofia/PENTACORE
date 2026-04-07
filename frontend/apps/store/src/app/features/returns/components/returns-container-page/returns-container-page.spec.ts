import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';

import { ReturnsContainerPage } from './returns-container-page';
import { ReturnsApiService } from '../../services/returns-api.service';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('ReturnsContainerPage', () => {
  let component: ReturnsContainerPage;
  let fixture: ComponentFixture<ReturnsContainerPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnsContainerPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ReturnsApiService,
          useValue: {
            getReturn: () => of({ id: 1, status: 'PENDING' }),
            cancelReturn: () => of(null),
          },
        },
        {
          provide: ConfirmationService,
          useValue: { confirm: vi.fn() },
        },
        {
          provide: MessageService,
          useValue: { add: vi.fn() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReturnsContainerPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

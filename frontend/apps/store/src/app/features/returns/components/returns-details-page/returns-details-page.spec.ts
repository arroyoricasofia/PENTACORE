import { describe, it, expect, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ReturnsDetailsPage } from './returns-details-page';
import { ReturnsContainerPage } from '../returns-container-page/returns-container-page';

describe('ReturnsDetailsPage', () => {
  let component: ReturnsDetailsPage;
  let fixture: ComponentFixture<ReturnsDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnsDetailsPage],
      providers: [
        provideRouter([]),
        {
          provide: ReturnsContainerPage,
          useValue: { refundRequest: signal(null) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReturnsDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

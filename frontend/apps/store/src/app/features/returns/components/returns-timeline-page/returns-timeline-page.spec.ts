import { describe, it, expect, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ReturnsTimelinePage } from './returns-timeline-page';
import { ReturnsContainerPage } from '../returns-container-page/returns-container-page';

describe('ReturnsTimelinePage', () => {
  let component: ReturnsTimelinePage;
  let fixture: ComponentFixture<ReturnsTimelinePage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnsTimelinePage],
      providers: [
        provideRouter([]),
        {
          provide: ReturnsContainerPage,
          useValue: { refundRequest: signal(null) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReturnsTimelinePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

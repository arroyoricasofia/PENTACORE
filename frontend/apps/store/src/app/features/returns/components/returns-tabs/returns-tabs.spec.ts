import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ReturnsTabs } from './returns-tabs';

describe('ReturnsTabs', () => {
  let component: ReturnsTabs;
  let fixture: ComponentFixture<ReturnsTabs>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnsTabs],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ReturnsTabs);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

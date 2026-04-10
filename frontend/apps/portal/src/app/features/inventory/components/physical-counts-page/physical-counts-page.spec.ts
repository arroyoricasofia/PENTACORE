import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { PhysicalCountsPage } from './physical-counts-page';

describe('PhysicalCountsPage', () => {
  let component: PhysicalCountsPage;
  let fixture: ComponentFixture<PhysicalCountsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PhysicalCountsPage],
      providers: [provideNoopAnimations()],
    }).compileComponents();

    fixture = TestBed.createComponent(PhysicalCountsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

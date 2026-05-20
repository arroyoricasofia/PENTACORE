import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { CategoryDetailsPage } from './category-details-page';
import { ConfirmationService } from 'primeng/api';

describe('CategoryDetailsPage', () => {
  let component: CategoryDetailsPage;
  let fixture: ComponentFixture<CategoryDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryDetailsPage, RouterTestingModule],
      providers: [ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(CategoryDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

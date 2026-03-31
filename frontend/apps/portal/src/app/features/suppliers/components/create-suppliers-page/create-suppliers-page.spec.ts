import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { CreateSuppliersPage } from './create-suppliers-page';

describe('CreateSuppliersPage', () => {
  let component: CreateSuppliersPage;
  let fixture: ComponentFixture<CreateSuppliersPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateSuppliersPage, RouterTestingModule],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateSuppliersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

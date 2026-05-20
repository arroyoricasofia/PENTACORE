import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { CreateCategory } from './create-category';
import { ConfirmationService } from 'primeng/api';

describe('CreateCategory', () => {
  let component: CreateCategory;
  let fixture: ComponentFixture<CreateCategory>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateCategory, ReactiveFormsModule, RouterTestingModule, NoopAnimationsModule],
      providers: [ConfirmationService],
    })
      .overrideTemplate(CreateCategory, '<div></div>')
      .compileComponents();

    fixture = TestBed.createComponent(CreateCategory);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateAccountsPage } from './create-accounts-page';

describe('CreateAccountsPage', () => {
  let component: CreateAccountsPage;
  let fixture: ComponentFixture<CreateAccountsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateAccountsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateAccountsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

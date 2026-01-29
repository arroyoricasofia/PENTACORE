import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditAccountsPage } from './edit-accounts-page';

describe('EditAccountsPage', () => {
  let component: EditAccountsPage;
  let fixture: ComponentFixture<EditAccountsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditAccountsPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EditAccountsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

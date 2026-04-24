import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddSystemAdministratorDialog } from './add-system-administrator-dialog';

describe('AddSystemAdministratorDialog', () => {
  let component: AddSystemAdministratorDialog;
  let fixture: ComponentFixture<AddSystemAdministratorDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddSystemAdministratorDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(AddSystemAdministratorDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SystemAdministratorsPage } from './system-administrators-page';

describe('SystemAdministratorsPage', () => {
  let component: SystemAdministratorsPage;
  let fixture: ComponentFixture<SystemAdministratorsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SystemAdministratorsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(SystemAdministratorsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

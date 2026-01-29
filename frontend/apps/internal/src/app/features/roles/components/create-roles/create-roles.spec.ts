import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateRoles } from './create-roles';

describe('CreateRoles', () => {
  let component: CreateRoles;
  let fixture: ComponentFixture<CreateRoles>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateRoles]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreateRoles);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

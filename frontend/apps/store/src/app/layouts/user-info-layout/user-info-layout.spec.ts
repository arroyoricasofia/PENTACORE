import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UserInfoLayout } from './user-info-layout';

describe('UserInfoLayout', () => {
  let component: UserInfoLayout;
  let fixture: ComponentFixture<UserInfoLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserInfoLayout]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UserInfoLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

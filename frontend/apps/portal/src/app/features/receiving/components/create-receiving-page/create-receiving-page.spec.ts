import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateReceivingPage } from './create-receiving-page';

describe('CreateReceivingPage', () => {
  let component: CreateReceivingPage;
  let fixture: ComponentFixture<CreateReceivingPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateReceivingPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreateReceivingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

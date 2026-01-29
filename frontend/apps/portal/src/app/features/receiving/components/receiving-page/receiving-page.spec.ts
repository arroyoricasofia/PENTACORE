import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReceivingPage } from './receiving-page';

describe('ReceivingPage', () => {
  let component: ReceivingPage;
  let fixture: ComponentFixture<ReceivingPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReceivingPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReceivingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

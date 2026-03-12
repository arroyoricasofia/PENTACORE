import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReceivingPage } from './receiving-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

describe('ReceivingPage', () => {
  let component: ReceivingPage;
  let fixture: ComponentFixture<ReceivingPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReceivingPage],
      providers: [provideRouter([]), provideAnimationsAsync('noop')],
    }).compileComponents();

    fixture = TestBed.createComponent(ReceivingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

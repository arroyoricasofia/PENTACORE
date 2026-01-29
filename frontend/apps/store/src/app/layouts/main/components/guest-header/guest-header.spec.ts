import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GuestHeader } from './guest-header';

describe('GuestHeader', () => {
  let component: GuestHeader;
  let fixture: ComponentFixture<GuestHeader>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GuestHeader],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(GuestHeader);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

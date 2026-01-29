import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RegisteredHeader } from './registered-header';

describe('RegisteredHeader', () => {
  let component: RegisteredHeader;
  let fixture: ComponentFixture<RegisteredHeader>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisteredHeader],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(RegisteredHeader);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

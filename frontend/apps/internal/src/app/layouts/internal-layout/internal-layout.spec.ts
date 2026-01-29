import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { InternalLayout } from './internal-layout';

describe('InternalLayout', () => {
  let component: InternalLayout;
  let fixture: ComponentFixture<InternalLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InternalLayout],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(InternalLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

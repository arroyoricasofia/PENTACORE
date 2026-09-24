import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SimpleChange } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ReturnPolicy } from '@pentacore/models';
import { vi } from 'vitest';
import { ReturnPolicyListModal } from './return-policy-list-modal';

describe('ReturnPolicyListModal', () => {
  let component: ReturnPolicyListModal;
  let fixture: ComponentFixture<ReturnPolicyListModal>;

  const mockPolicies: ReturnPolicy[] = [
    {
      id: 1,
      name: 'Melamine Return Policy',
      content: '<p>The company will not be held liable for delays, loss, or damage once the items are released.</p>',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 2,
      name: 'Standard Return Policy',
      content: 'Short content',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  beforeEach(async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [ReturnPolicyListModal],
      providers: [provideNoopAnimations()],
    }).compileComponents();

    fixture = TestBed.createComponent(ReturnPolicyListModal);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should toggle expandedPolicyId on toggleExpand', () => {
    const mockEvent = {
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
    } as unknown as Event;

    expect(component.expandedPolicyId).toBeNull();

    component.toggleExpand(1, mockEvent);
    expect(component.expandedPolicyId).toBe(1);
    expect(mockEvent.preventDefault).toHaveBeenCalled();
    expect(mockEvent.stopPropagation).toHaveBeenCalled();

    component.toggleExpand(1, mockEvent);
    expect(component.expandedPolicyId).toBeNull();
  });

  it('should emit policySelected on onApply when policy is selected', () => {
    const emitSpy = vi.spyOn(component.policySelected, 'emit');
    const closeSpy = vi.spyOn(component.visibleChange, 'emit');

    component.selectedPolicy = mockPolicies[0];
    component.onApply();

    expect(emitSpy).toHaveBeenCalledWith(mockPolicies[0]);
    expect(component.visible).toBe(false);
    expect(closeSpy).toHaveBeenCalledWith(false);
  });

  it('should not emit policySelected on onApply when no policy is selected', () => {
    const emitSpy = vi.spyOn(component.policySelected, 'emit');

    component.selectedPolicy = null;
    component.onApply();

    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should reset selection to current policy or null on onCancel and onDialogHide', () => {
    const visibleSpy = vi.spyOn(component.visibleChange, 'emit');

    component.policies = mockPolicies;
    component.currentPolicyId = null;
    component.selectedPolicy = mockPolicies[0];
    component.expandedPolicyId = 1;

    component.onCancel();
    expect(component.selectedPolicy).toBeNull();
    expect(component.expandedPolicyId).toBeNull();
    expect(component.visible).toBe(false);
    expect(visibleSpy).toHaveBeenCalledWith(false);

    component.currentPolicyId = 2;
    component.selectedPolicy = mockPolicies[0];
    component.expandedPolicyId = 2;

    component.onDialogHide();
    expect(component.selectedPolicy).toEqual(mockPolicies[1]);
    expect(component.expandedPolicyId).toBeNull();
    expect(visibleSpy).toHaveBeenCalledWith(false);
  });

  it('should identify current policy correctly using isCurrentPolicy', () => {
    component.currentPolicyId = 1;
    expect(component.isCurrentPolicy(1)).toBe(true);
    expect(component.isCurrentPolicy(2)).toBe(false);

    component.currentPolicyId = null;
    component.currentPolicy = mockPolicies[1];
    expect(component.isCurrentPolicy(2)).toBe(true);
    expect(component.isCurrentPolicy(1)).toBe(false);

    component.currentPolicy = null;
    expect(component.isCurrentPolicy(1)).toBe(false);
  });

  it('should pre-select current policy when visible is true on changes', () => {
    component.policies = mockPolicies;
    component.currentPolicyId = 2;
    component.visible = true;

    component.ngOnChanges({
      visible: new SimpleChange(false, true, true),
      currentPolicyId: new SimpleChange(null, 2, true),
    });

    expect(component.selectedPolicy).toEqual(mockPolicies[1]);
  });

  it('should strip HTML tags properly', () => {
    expect(component.stripHtml('')).toBe('');
    expect(component.stripHtml('<p>Hello <strong>World</strong></p>')).toBe('Hello World');
  });

  it('should support loading input', () => {
    component.loading = true;
    component.policies = [];
    fixture.detectChanges();

    expect(component.loading).toBe(true);
  });
});



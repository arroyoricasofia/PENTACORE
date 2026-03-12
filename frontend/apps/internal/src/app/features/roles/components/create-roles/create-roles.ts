import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-create-roles',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './create-roles.html',
  styleUrl: './create-roles.scss',
})
export class CreateRoles {
  roleName = '';
  briefDescription = '';

  createRole() {
    if (!this.roleName.trim()) {
      alert('Validation Error: Please enter a Role Name.');
      return;
    }

    // Alert mimicking a successful creation
    alert(`Success!\n\nRole Name: ${this.roleName}\nDescription: ${this.briefDescription}`);

    // Reset form after creation (optional)
    this.roleName = '';
    this.briefDescription = '';
  }

  closeModal() {
    alert('Action: Close modal triggered.');
    // Logic to emit a close event to the parent component or dialog service would go here
  }
}

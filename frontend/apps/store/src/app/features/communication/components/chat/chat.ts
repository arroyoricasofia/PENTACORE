import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

// ✅ Fix 1: Extracted message type to keep the array type clean and reusable
interface ChatMessage {
  type: 'text' | 'image' | 'file';
  text?: string;
  imageUrl?: string;
  fileData?: { name: string; size: string };
  sender: 'user' | 'bot';
  time: Date;
}

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat.html',
  styleUrl: './chat.scss',
})
export class Chat {
  // ✅ Fix 2: Removed redundant type annotations inferred from literals
  isChatOpen = false;
  isCalling = false;
  newMessage = '';

  // ✅ Fix 3: Replaced Array<T> with T[]
  messages: ChatMessage[] = [];

  toggleChat() {
    this.isChatOpen = !this.isChatOpen;
  }

  startCall() {
    this.isCalling = true;
  }

  endCall() {
    this.isCalling = false;
  }

  sendMessage() {
    if (this.newMessage.trim()) {
      this.messages.push({
        type: 'text',
        text: this.newMessage,
        sender: 'user',
        time: new Date(),
      });
      this.newMessage = '';
    }
  }

  // ✅ Fix 4: Replaced `any` with `Event` and cast target to HTMLInputElement
  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.messages.push({
        type: 'file',
        fileData: {
          name: file.name,
          size: (file.size / 1024).toFixed(1) + ' KB',
        },
        sender: 'user',
        time: new Date(),
      });
    }
    input.value = '';
  }

  // ✅ Fix 5: Replaced `any` with `Event` and `ProgressEvent<FileReader>` for reader
  onImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e: ProgressEvent<FileReader>) => {
        this.messages.push({
          type: 'image',
          imageUrl: e.target?.result as string,
          sender: 'user',
          time: new Date(),
        });
      };
      reader.readAsDataURL(file);
    }
    input.value = '';
  }
}

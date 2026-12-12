import { Component, AfterViewInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL, BACKEND_ENABLED } from '../../config/api.config';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './contact.component.html',
  styleUrls: ['./contact.component.css']
})
export class ContactComponent implements AfterViewInit {
  form = {
    firstName: '',
    lastName: '',
    email: '',
    service: '',
    message: ''
  };

  /** false on a UI-only deploy, or after the server proved unreachable → mailto fallback. */
  backendEnabled = BACKEND_ENABLED;
  readonly ownerEmail = 'choeunlyhuoy@gmail.com';

  selectedFile: File | null = null;
  selectedFileName = '';
  sending = false;
  sent = false;

  // OTP Verification States
  sendingOtp = false;
  otpSent = false;
  otpCode = '';

  contactItems = [
    { icon: '📧', title: 'Email',    value: 'choeunlyhuoy@gmail.com', hint: 'Click to copy' },
    { icon: '📞', title: 'Phone',    value: '+885 71 591 9535',      hint: 'Click to copy' },
    { icon: '📍', title: 'Location', value: 'Phnom Penh, Cambodia',  hint: 'Open in Maps' }
  ];

  socials = [
    { icon: 'assets/github.svg',    label: 'GitHub',    url: 'https://github.com/ChoeunLyhuoy' },
    { icon: 'assets/linkedin.svg',  label: 'LinkedIn',  url: 'https://linkedin.com/' },
    { icon: 'assets/telegram.svg',  label: 'Telegram',  url: 'https://t.me/ChLyhuoy' },
    { icon: 'assets/instagram.svg', label: 'Instagram', url: 'https://www.instagram.com/choeun_lyhuoy?igsh=MXZpOTBlbXMxNXB2dQ%3D%3D&utm_source=qr' },
    { icon: 'assets/facebook.svg',  label: 'Facebook',  url: 'https://www.facebook.com/share/1DfX2tVigA/?mibextid=wwXIfr' }
  ];

  services = [
    'Job Opportunity',
    'Full-Stack Web Development',
    'Backend / API Development',
    'Frontend Development',
    'Mobile App (Flutter)',
    'Other'
  ];

  ngAfterViewInit(): void {
    // Relies on the global IntersectionObserver defined securely in app.component.ts
  }

  onFileChange(event: any): void {
    const file = event.target.files?.[0];
    if (file) {
      this.selectedFile = file;
      this.selectedFileName = file.name;
    } else {
      this.selectedFile = null;
      this.selectedFileName = '';
    }
  }

  private http = inject(HttpClient);
  private toast = inject(ToastService);

  get canSubmit(): boolean {
    if (this.sending || this.sent) return false;
    if (!this.backendEnabled) {
      return !!(this.form.firstName.trim() && /\S+@\S+\.\S+/.test(this.form.email) && this.form.message.trim());
    }
    return this.otpSent && this.otpCode.length === 6;
  }

  /** Contact cards are interactive: copy email/phone, open location in maps. */
  onItem(item: { title: string; value: string }, ev: MouseEvent): void {
    if (item.title === 'Location') {
      window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.value)}`, '_blank', 'noopener');
      return;
    }
    const done = () => {
      this.toast.show('📋', `${item.title} copied`, item.value);
      window.dispatchEvent(new CustomEvent('fx-burst', { detail: { x: ev.clientX, y: ev.clientY, count: 24 } }));
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(item.value).then(done, () => this.toast.show('⚠️', 'Could not copy', item.value));
    } else {
      this.toast.show('ℹ️', item.title, item.value);
    }
  }

  /** Server unreachable (no backend deployed / offline): switch the form to email mode. */
  private goOffline(): void {
    this.backendEnabled = false;
    this.toast.show('✉️', 'Switched to email mode', 'The message server is unavailable, so your email app will be used instead.', 5000);
  }

  private isUnreachable(err: any): boolean {
    return !err || err.status === 0 || err.status === 404 || err.status >= 500;
  }

  /** UI-only submit: open the visitor's email client with everything pre-filled. */
  private sendViaMail(): void {
    const f = this.form;
    const subject = `Portfolio enquiry${f.service ? ' – ' + f.service : ''} from ${f.firstName} ${f.lastName}`.trim();
    const body = `${f.message}\n\n—\n${f.firstName} ${f.lastName}\n${f.email}${f.service ? '\nService: ' + f.service : ''}`;
    window.location.href = `mailto:${this.ownerEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    this.sent = true;
    this.toast.show('🚀', 'Opening your email app…', 'Just press Send there to deliver your message.');
    setTimeout(() => { this.sent = false; }, 4000);
  }

  sendOtp(): void {
    if (!this.form.email || this.sendingOtp || this.otpSent) return;
    this.sendingOtp = true;

    this.http.post<any>(`${API_BASE_URL}/api/contact/send-otp`, { email: this.form.email }).subscribe({
      next: (res) => {
        this.sendingOtp = false;
        this.otpSent = true;
        this.toast.show('📨', 'Verification code sent', 'Check your inbox for the 6-digit code.');
        if (res.debugOtp) {
          this.toast.show('🧪', 'Local testing mode', `Code ${res.debugOtp} was filled in automatically.`, 6000);
          this.otpCode = res.debugOtp;
        }
      },
      error: (err) => {
        this.sendingOtp = false;
        if (this.isUnreachable(err)) { this.goOffline(); return; }
        this.toast.show('⚠️', 'Could not send code', err.error?.error || 'Please check your email and try again.', 5000);
      }
    });
  }

  submit(): void {
    if (!this.canSubmit) return;
    if (!this.backendEnabled) { this.sendViaMail(); return; }
    this.sending = true;

    const formData = new FormData();
    formData.append('firstName', this.form.firstName);
    formData.append('lastName', this.form.lastName);
    formData.append('email', this.form.email);
    formData.append('service', this.form.service);
    formData.append('message', this.form.message);
    formData.append('otpCode', this.otpCode);
    if (this.selectedFile) {
      formData.append('file', this.selectedFile);
    }

    this.http.post(`${API_BASE_URL}/api/contact`, formData).subscribe({
      next: () => {
        this.sending = false;
        this.sent = true;
        this.form = { firstName: '', lastName: '', email: '', service: '', message: '' };
        this.selectedFile = null;
        this.selectedFileName = '';
        this.otpSent = false;
        this.otpCode = '';
        const fileInput = document.getElementById('contactFile') as HTMLInputElement;
        if (fileInput) fileInput.value = '';
        
        this.toast.show('✅', 'Message sent!', "Thanks — I'll get back to you within 24 hours.");
        window.dispatchEvent(new CustomEvent('fx-burst', { detail: { count: 90 } }));
        setTimeout(() => { this.sent = false; }, 4000);
      },
      error: (err) => {
        this.sending = false;
        if (this.isUnreachable(err)) { this.goOffline(); this.sendViaMail(); return; }
        this.toast.show('⚠️', 'Message not sent', err.error?.error || 'Please try again.', 5000);
      }
    });
  }
}

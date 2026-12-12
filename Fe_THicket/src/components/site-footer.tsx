import Image from 'next/image';
import { ArrowUp, ArrowUpRight, Facebook, Instagram, MapPin, Phone, Youtube } from 'lucide-react';

const socialLinks = [
  {
    name: 'Facebook', account: 'Thanh Hóa FC', Icon: Facebook,
    href: 'https://www.facebook.com/DongAThanhHoaFootballClub/',
  },
  {
    name: 'Instagram', account: 'ASEAN United FC', Icon: Instagram,
    href: 'https://www.instagram.com/aseanutdfc/',
  },
  {
    name: 'YouTube', account: 'V.League', Icon: Youtube,
    href: 'https://www.youtube.com/@V.League.Official',
  },
];

type SiteFooterProps = {
  navigation: readonly { name: string; href: string }[];
  showTickets: () => void;
};

export function SiteFooter({ navigation, showTickets }: SiteFooterProps) {
  return (
    <footer className="site-footer">
      <div className="shell footer-grid">
        <div className="footer-identity">
          <a href="#trang-chu" className="footer-brand" aria-label="THicket, về trang chủ">
            <Image src="/teams/thanh-hoa-fc.webp" alt="" width={88} height={88} />
            <span>THicket<span className="footer-brand-dot">.</span></span>
          </a>
          <p>Vé bóng đá Thanh Hóa</p>
        </div>

        <nav aria-labelledby="footer-navigation">
          <h2 id="footer-navigation">Điều hướng</h2>
          <ul className="footer-navigation">
            {navigation.map(({ name, href }) => <li key={href}><a href={href}>{name}</a></li>)}
            <li><button type="button" onClick={showTickets}>Vé của tôi</button></li>
          </ul>
        </nav>

        <section aria-labelledby="footer-contact">
          <h2 id="footer-contact">Liên hệ CLB</h2>
          <address className="footer-contact">
            <a href="https://www.google.com/maps/search/?api=1&query=37+L%C3%AA+Qu%C3%BD+%C4%90%C3%B4n%2C+H%E1%BA%A1c+Th%C3%A0nh%2C+Thanh+H%C3%B3a" target="_blank" rel="noopener noreferrer">
              <MapPin size={17} aria-hidden="true" />
              <span>37 Lê Quý Đôn, phường Hạc Thành, tỉnh Thanh Hóa</span>
            </a>
            <a href="tel:+84836365366">
              <Phone size={17} aria-hidden="true" />
              <span>0836 365 366</span>
            </a>
          </address>
          <ul className="footer-social" aria-label="Mạng xã hội">
            {socialLinks.map(({ name, account, Icon, href }) => (
              <li key={name}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${name} · ${account} (mở tab mới)`} title={`${name} · ${account}`}>
                  <Icon size={20} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="footer-operator">
          <h2 id="footer-operator">Đơn vị quản lý CLB</h2>
          <p className="footer-company">Công ty Cổ phần Phát triển Bóng đá Thanh Hóa</p>
          <dl className="footer-registration">
            <div><dt>Mã số thuế</dt><dd>2803239751</dd></div>
            <div><dt>Ngày đăng ký</dt><dd><time dateTime="2026-08-04">04/08/2026</time></dd></div>
          </dl>
          <a className="footer-club-link" href="https://vpf.vn/team/dong-a-thanh-hoa/" target="_blank" rel="noopener noreferrer">
            Hồ sơ CLB tại VPF <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </section>
      </div>

      <div className="footer-bottom">
        <div className="shell footer-bottom-inner">
          <small>© {new Date().getFullYear()} THicket</small>
          <a href="#trang-chu">Về đầu trang <ArrowUp size={17} aria-hidden="true" /></a>
        </div>
      </div>
    </footer>
  );
}

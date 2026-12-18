import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL, TERMS_EFFECTIVE } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Chính sách bảo mật · Stayly",
  description: "Stayly thu thập, sử dụng, lưu trữ và bảo vệ dữ liệu cá nhân của chủ trọ và người thuê như thế nào.",
};

export default function PrivacyPage() {
  const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;
  return (
    <>
      <h1>Chính sách bảo mật</h1>
      <p className="text-sm text-[#6C668A]">Áp dụng từ ngày {TERMS_EFFECTIVE}.</p>

      <p>
        Chính sách này giải thích Stayly ({LEGAL.site.replace("https://", "")}) thu thập, sử dụng, chia sẻ, lưu trữ và bảo vệ dữ liệu cá nhân như thế nào,
        theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP. Chính sách áp dụng cho chủ trọ, nhân viên của chủ trọ, và người thuê
        có thông tin được lưu trên Stayly.
      </p>

      <h2 id="vai-tro">1. Ai chịu trách nhiệm về dữ liệu</h2>
      <p>
        Stayly do {LEGAL.operatorKind} <strong>{LEGAL.operator}</strong> vận hành (sau đây gọi là &quot;Stayly&quot; hoặc &quot;chúng tôi&quot;). Liên hệ: {mail}.
      </p>
      <ul>
        <li>
          <strong>Dữ liệu tài khoản của chủ trọ và nhân viên:</strong> Stayly quyết định mục đích và cách xử lý, nên là bên kiểm soát và xử lý dữ liệu.
        </li>
        <li>
          <strong>Dữ liệu người thuê do chủ trọ nhập:</strong> chủ trọ quyết định thu thập thông tin gì và dùng để làm gì, nên chủ trọ là{" "}
          <strong>bên kiểm soát dữ liệu</strong>. Stayly là <strong>bên xử lý dữ liệu</strong>: chỉ lưu trữ và xử lý theo thao tác của chủ trọ trên Stayly
          và theo <Link href="/terms#xu-ly-du-lieu">Điều khoản sử dụng</Link>, để cung cấp dịch vụ cho chủ trọ.
        </li>
      </ul>

      <h2 id="du-lieu">2. Dữ liệu chúng tôi xử lý</h2>
      <table>
        <thead>
          <tr>
            <th>Nhóm</th>
            <th>Dữ liệu</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Tài khoản</td>
            <td>Họ tên, email, mật khẩu (chỉ lưu dạng đã băm, không ai đọc được), vai trò trong nhà trọ, thời điểm đồng ý điều khoản.</td>
          </tr>
          <tr>
            <td>Đăng nhập và bảo mật</td>
            <td>
              Phiên đăng nhập, địa chỉ IP và loại trình duyệt khi đăng nhập hoặc đặt lại mật khẩu (để chống dò mật khẩu), nhật ký thao tác trong nhà trọ.
            </td>
          </tr>
          <tr>
            <td>Nhà trọ</td>
            <td>Nhà, phòng, giá thuê, dịch vụ, cài đặt, tài khoản ngân hàng nhận tiền của chủ trọ.</td>
          </tr>
          <tr>
            <td>Người thuê</td>
            <td>
              Họ tên, số điện thoại, email, ngày sinh, số CCCD và ngày cấp, địa chỉ thường trú, ghi chú; hợp đồng, người ở cùng, chỉ số điện nước, hóa đơn,
              công nợ và các khoản đã trả.
            </td>
          </tr>
          <tr>
            <td>Giao dịch ngân hàng</td>
            <td>
              Khi chủ trọ kết nối SePay: số tiền, thời gian, nội dung chuyển khoản và mã giao dịch của các khoản tiền vào tài khoản của chủ trọ. Nội dung chuyển
              khoản có thể có tên người chuyển.
            </td>
          </tr>
          <tr>
            <td>Thanh toán gói Stayly</td>
            <td>Đơn gia hạn, số tiền, và giao dịch chuyển vào tài khoản của Stayly.</td>
          </tr>
          <tr>
            <td>Dữ liệu lỗi kỹ thuật</td>
            <td>
              Khi ứng dụng gặp lỗi: mô tả lỗi, trang đang mở (đã che mã bí mật trong đường dẫn), loại trình duyệt và mã tài khoản dạng ngẫu nhiên. Email, số
              điện thoại và số CCCD được lọc bỏ trước khi gửi đi.
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        Stayly <strong>không</strong> thu thập ảnh CCCD, vị trí, danh bạ, và không dùng cookie quảng cáo hay công cụ theo dõi hành vi.
      </p>

      <h2 id="muc-dich">3. Mục đích xử lý</h2>
      <ul>
        <li>Cung cấp dịch vụ: quản lý phòng, hợp đồng, chốt số điện nước, lập và gửi hóa đơn, theo dõi công nợ, đối soát chuyển khoản.</li>
        <li>Gửi email cần thiết cho dịch vụ: đặt lại mật khẩu, nhắc gia hạn, xác nhận thanh toán.</li>
        <li>Thu phí gói dịch vụ Stayly.</li>
        <li>Bảo vệ tài khoản và hệ thống: chống dò mật khẩu, phát hiện truy cập bất thường, ghi nhật ký thao tác.</li>
        <li>Phát hiện và sửa lỗi phần mềm.</li>
        <li>Thực hiện nghĩa vụ theo quy định của pháp luật, yêu cầu hợp pháp của cơ quan nhà nước có thẩm quyền.</li>
      </ul>
      <p>
        Stayly <strong>không bán</strong> dữ liệu cá nhân, không dùng cho quảng cáo, và không dùng dữ liệu người thuê cho bất kỳ mục đích nào của riêng
        Stayly ngoài việc cung cấp dịch vụ cho chủ trọ.
      </p>
      <p>
        Stayly xử lý dữ liệu khi có sự đồng ý của chủ thể dữ liệu, hoặc trong các trường hợp pháp luật cho phép xử lý không cần sự đồng ý (ví dụ để thực hiện
        hợp đồng mà chủ thể dữ liệu là một bên, hoặc để thực hiện nghĩa vụ theo quy định của pháp luật).
      </p>

      <h2 id="nguoi-thue">4. Dành cho người thuê</h2>
      <p>
        Thông tin của bạn được chủ trọ nhập vào Stayly để làm hợp đồng, lập hóa đơn, theo dõi tiền thuê và khai báo tạm trú. Chỉ chủ trọ và người được chủ trọ
        cấp quyền trong nhà trọ đó xem được thông tin của bạn. Nhân viên Stayly không xem dữ liệu người thuê, trừ khi cần để xử lý sự cố theo yêu cầu của chủ
        trọ.
      </p>
      <ul>
        <li>
          Chủ trọ phải được bạn đồng ý trước khi lưu số CCCD; Stayly ghi lại thời điểm chủ trọ xác nhận điều này. Số CCCD được mã hóa khi lưu và chỉ hiện 4 số
          cuối; mỗi lần xem số đầy đủ đều được ghi nhật ký.
        </li>
        <li>Link hóa đơn và link xem công nợ chủ trọ gửi cho bạn là mã ngẫu nhiên; chủ trọ có thể đổi hoặc tắt link bất cứ lúc nào.</li>
        <li>
          Muốn xem, sửa, xóa thông tin hoặc rút lại đồng ý: liên hệ chủ trọ trước, vì chủ trọ là bên quyết định về dữ liệu này. Nếu chủ trọ không phản hồi,
          gửi email đến {mail}; Stayly sẽ chuyển yêu cầu cho chủ trọ và hỗ trợ xử lý.
        </li>
      </ul>

      <h2 id="ben-nhan">5. Bên nhận dữ liệu và nơi lưu trữ</h2>
      <p>Stayly dùng các nhà cung cấp sau để vận hành dịch vụ. Mỗi bên chỉ nhận phần dữ liệu cần cho việc của mình:</p>
      <table>
        <thead>
          <tr>
            <th>Nhà cung cấp</th>
            <th>Việc</th>
            <th>Nơi xử lý</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Neon (trên Amazon Web Services)</td>
            <td>Cơ sở dữ liệu: toàn bộ dữ liệu của Stayly</td>
            <td>Singapore</td>
          </tr>
          <tr>
            <td>Vercel</td>
            <td>Chạy ứng dụng web</td>
            <td>Singapore; tệp giao diện tĩnh phân phối qua mạng toàn cầu</td>
          </tr>
          <tr>
            <td>Resend</td>
            <td>Gửi email: địa chỉ email người nhận và nội dung email</td>
            <td>Nhật Bản</td>
          </tr>
          <tr>
            <td>Sentry</td>
            <td>Theo dõi lỗi kỹ thuật (đã lọc dữ liệu cá nhân, xem mục 2)</td>
            <td>Liên minh châu Âu</td>
          </tr>
          <tr>
            <td>VietQR (img.vietqr.io)</td>
            <td>Tạo ảnh mã QR chuyển khoản: số tài khoản nhận, số tiền, mã thanh toán (không có tên người thuê)</td>
            <td>Việt Nam</td>
          </tr>
          <tr>
            <td>SePay</td>
            <td>Báo giao dịch chuyển khoản về Stayly, khi chủ trọ hoặc Stayly kết nối</td>
            <td>Việt Nam</td>
          </tr>
        </tbody>
      </table>
      <p>
        Vì máy chủ đặt ở nước ngoài, dữ liệu cá nhân được chuyển ra ngoài lãnh thổ Việt Nam. Stayly thực hiện các thủ tục về chuyển dữ liệu cá nhân ra nước
        ngoài theo quy định của pháp luật và chỉ dùng nhà cung cấp có cam kết bảo mật dữ liệu. Stayly cũng có thể cung cấp dữ liệu cho cơ quan nhà nước có thẩm
        quyền khi có yêu cầu hợp pháp.
      </p>

      <h2 id="bao-ve">6. Cách chúng tôi bảo vệ dữ liệu</h2>
      <ul>
        <li>Mọi kết nối dùng HTTPS.</li>
        <li>Số CCCD mã hóa AES-256-GCM trước khi lưu; khóa mã hóa tách riêng khỏi cơ sở dữ liệu.</li>
        <li>Dữ liệu của mỗi nhà trọ được cách ly ở tầng cơ sở dữ liệu: tài khoản của nhà trọ này không đọc được dữ liệu nhà trọ khác.</li>
        <li>Mật khẩu chỉ lưu dạng băm; khóa tạm khi đăng nhập sai nhiều lần; link đặt lại mật khẩu hết hạn sau 1 giờ và chỉ dùng được một lần.</li>
        <li>Phân quyền chủ trọ, quản lý, nhân viên; ghi nhật ký các thao tác quan trọng.</li>
      </ul>

      <h2 id="luu-tru">7. Thời gian lưu trữ</h2>
      <ul>
        <li>Dữ liệu được lưu trong thời gian chủ trọ dùng Stayly. Chủ trọ có thể tự sửa hoặc xóa thông tin người thuê, kể cả xóa riêng số CCCD.</li>
        <li>
          Khi chủ trọ yêu cầu xóa tài khoản hoặc nhà trọ, Stayly xóa dữ liệu trong vòng 30 ngày. Bản sao lưu tự động của nhà cung cấp cơ sở dữ liệu hết hạn
          theo chu kỳ, tối đa 30 ngày.
        </li>
        <li>Chủ trọ nên xóa số CCCD khi người thuê đã trả phòng và không còn cần lưu theo quy định.</li>
        <li>Phiên đăng nhập hết hạn sau 30 ngày; dữ liệu lỗi kỹ thuật tự xóa theo thời hạn lưu của Sentry (tối đa 90 ngày).</li>
      </ul>

      <h2 id="quyen">8. Quyền của bạn</h2>
      <p>Theo Luật Bảo vệ dữ liệu cá nhân, bạn có quyền:</p>
      <ul>
        <li>được biết về việc xử lý dữ liệu của mình; đồng ý hoặc không đồng ý, và rút lại sự đồng ý;</li>
        <li>xem, chỉnh sửa, nhận bản sao dữ liệu của mình;</li>
        <li>yêu cầu xóa, hạn chế xử lý, hoặc phản đối việc xử lý dữ liệu;</li>
        <li>khiếu nại, tố cáo, khởi kiện và yêu cầu bồi thường thiệt hại theo quy định của pháp luật.</li>
      </ul>
      <p>
        Chủ trọ có thể tự thực hiện phần lớn các quyền này trong Stayly. Các yêu cầu khác gửi đến {mail}, ghi rõ email tài khoản hoặc tên nhà trọ. Stayly xác nhận
        đã nhận yêu cầu trong 2 ngày làm việc và xử lý trong thời hạn pháp luật quy định. Rút lại đồng ý không ảnh hưởng đến việc xử lý đã thực hiện trước đó.
      </p>

      <h2 id="su-co">9. Khi có sự cố</h2>
      <p>
        Nếu phát hiện dữ liệu cá nhân bị lộ, mất hoặc bị truy cập trái phép, Stayly sẽ khắc phục, thông báo cho cơ quan chuyên trách bảo vệ dữ liệu cá nhân
        (Bộ Công an) trong 72 giờ kể từ khi phát hiện, và thông báo cho chủ trọ cùng những người bị ảnh hưởng theo quy định.
      </p>

      <h2 id="tre-em">10. Trẻ em</h2>
      <p>
        Tài khoản Stayly dành cho người từ đủ 18 tuổi. Nếu người thuê hoặc người ở cùng là trẻ em, chủ trọ chỉ được lưu thông tin khi có sự đồng ý của cha, mẹ
        hoặc người giám hộ theo quy định về dữ liệu cá nhân của trẻ em.
      </p>

      <h2 id="cookie">11. Cookie</h2>
      <p>
        Stayly chỉ dùng cookie cần thiết để giữ đăng nhập (một cookie cho khu vực chủ trọ, một cookie riêng cho khu vực quản trị). Không có cookie quảng cáo hay
        phân tích.
      </p>

      <h2 id="thay-doi">12. Thay đổi chính sách</h2>
      <p>
        Khi chính sách thay đổi đáng kể, Stayly sẽ thông báo và đề nghị chủ trọ đồng ý lại ở lần đăng nhập tiếp theo. Ngày áp dụng luôn ghi ở đầu trang.
      </p>

      <h2 id="lien-he">13. Liên hệ</h2>
      <p>
        {LEGAL.operator} — {mail}
      </p>
    </>
  );
}

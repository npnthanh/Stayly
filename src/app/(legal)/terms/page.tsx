import type { Metadata } from "next";
import Link from "next/link";
import { GRACE_DAYS } from "@/lib/subscription/rules";
import { LEGAL, TERMS_EFFECTIVE } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng · Stayly",
  description: "Điều khoản sử dụng dịch vụ quản lý phòng trọ Stayly.",
};

export default function TermsPage() {
  const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;
  return (
    <>
      <h1>Điều khoản sử dụng</h1>
      <p className="text-sm text-[#6C668A]">Áp dụng từ ngày {TERMS_EFFECTIVE}.</p>

      <p>
        Điều khoản này là thỏa thuận giữa bạn (chủ trọ, hoặc người được chủ trọ mời vào quản lý nhà trọ) và {LEGAL.operatorKind}{" "}
        <strong>{LEGAL.operator}</strong>, người vận hành Stayly (&quot;Stayly&quot;, &quot;chúng tôi&quot;). Khi đăng ký hoặc tiếp tục dùng Stayly, bạn đồng ý
        với Điều khoản này và <Link href="/privacy">Chính sách bảo mật</Link>.
      </p>

      <h2 id="dich-vu">1. Dịch vụ</h2>
      <p>
        Stayly là phần mềm giúp chủ trọ quản lý phòng, người thuê, hợp đồng, chỉ số điện nước, hóa đơn, công nợ và đối soát chuyển khoản. Stayly là công cụ:
        chúng tôi không phải một bên trong quan hệ cho thuê giữa bạn và người thuê, và không chịu trách nhiệm về giá, điều kiện thuê hay số tiền bạn thu.
      </p>

      <h2 id="tai-khoan">2. Tài khoản</h2>
      <ul>
        <li>Bạn phải đủ 18 tuổi và cung cấp thông tin đúng khi đăng ký.</li>
        <li>Bạn giữ bí mật mật khẩu và chịu trách nhiệm về mọi thao tác trong tài khoản của mình và của người bạn cấp quyền vào nhà trọ.</li>
        <li>Báo ngay cho Stayly qua {mail} nếu nghi tài khoản bị người khác dùng.</li>
      </ul>

      <h2 id="thanh-toan">3. Dùng thử, gói dịch vụ và thanh toán</h2>
      <ul>
        <li>Tài khoản mới được dùng thử miễn phí 14 ngày. Giá các gói hiện ở trang Gói dịch vụ trong ứng dụng.</li>
        <li>
          Bạn trả trước theo kỳ 1, 6 hoặc 12 tháng bằng chuyển khoản, ghi đúng nội dung (mã đơn) Stayly cung cấp. Gói được gia hạn khi Stayly nhận đủ tiền.
        </li>
        <li>
          Khi hết hạn mà chưa gia hạn, nhà trọ chuyển sang trạng thái quá hạn và vẫn dùng được thêm {GRACE_DAYS} ngày. Sau đó nhà trọ bị tạm khóa: dữ liệu giữ
          nguyên, và mở lại ngay khi bạn gia hạn. Bạn cũng có thể chuyển về gói Miễn phí nếu số phòng nằm trong giới hạn của gói này.
        </li>
        <li>
          Stayly có thể thay đổi giá và sẽ báo trước ít nhất 30 ngày; giá mới không ảnh hưởng đến thời gian bạn đã trả.
        </li>
        <li>
          Tiền đã trả không được hoàn lại cho thời gian chưa dùng, trừ khi Stayly thu nhầm, hoặc Stayly ngừng cung cấp dịch vụ (khi đó Stayly hoàn phần tiền
          tương ứng với thời gian chưa dùng).
        </li>
      </ul>

      <h2 id="du-lieu-nguoi-thue">4. Trách nhiệm của bạn với dữ liệu người thuê</h2>
      <p>
        Với dữ liệu người thuê bạn nhập vào Stayly, bạn là <strong>bên kiểm soát dữ liệu</strong> theo Luật Bảo vệ dữ liệu cá nhân. Bạn cam kết:
      </p>
      <ul>
        <li>
          có cơ sở hợp pháp trước khi nhập dữ liệu của người thuê; với <strong>số CCCD</strong>, phải được người thuê đồng ý, và tự xác nhận điều này trong
          Stayly mỗi lần nhập;
        </li>
        <li>cho người thuê biết thông tin nào được lưu, để làm gì, ai xem được (có thể dẫn họ đến mục 4 của Chính sách bảo mật);</li>
        <li>chỉ nhập dữ liệu cần thiết; không lưu ảnh CCCD, thông tin sức khỏe, tôn giáo hay dữ liệu nhạy cảm khác vào ghi chú;</li>
        <li>đáp ứng yêu cầu xem, sửa, xóa, rút lại đồng ý của người thuê trong thời hạn pháp luật quy định;</li>
        <li>xóa dữ liệu khi không còn cần, ví dụ số CCCD của người đã trả phòng;</li>
        <li>chịu trách nhiệm về nội dung hóa đơn, tin nhắn và link bạn gửi cho người thuê.</li>
      </ul>

      <h2 id="xu-ly-du-lieu">5. Stayly xử lý dữ liệu thay bạn</h2>
      <p>Với dữ liệu người thuê, Stayly là bên xử lý dữ liệu và cam kết:</p>
      <ul>
        <li>chỉ xử lý dữ liệu theo thao tác của bạn trên Stayly và để cung cấp dịch vụ cho bạn; không dùng cho mục đích riêng của Stayly;</li>
        <li>giữ bí mật dữ liệu; chỉ người vận hành Stayly có quyền truy cập kỹ thuật, và chỉ khi cần để xử lý sự cố;</li>
        <li>
          áp dụng các biện pháp bảo vệ nêu ở <Link href="/privacy#bao-ve">Chính sách bảo mật</Link>, và chỉ dùng các nhà cung cấp liệt kê ở{" "}
          <Link href="/privacy#ben-nhan">mục 5</Link> của chính sách; khi thêm nhà cung cấp mới sẽ cập nhật danh sách và thông báo cho bạn;
        </li>
        <li>hỗ trợ bạn đáp ứng yêu cầu của người thuê về dữ liệu của họ;</li>
        <li>thông báo cho bạn không chậm trễ khi có sự cố làm lộ hoặc mất dữ liệu nhà trọ của bạn;</li>
        <li>khi bạn ngừng dùng và yêu cầu xóa, xóa dữ liệu nhà trọ trong vòng 30 ngày, sau khi bạn đã có cơ hội nhận bản xuất dữ liệu;</li>
        <li>cung cấp thông tin cần thiết để bạn chứng minh việc tuân thủ pháp luật về dữ liệu cá nhân.</li>
      </ul>

      <h2 id="cam">6. Hành vi bị cấm</h2>
      <ul>
        <li>Dùng Stayly cho mục đích trái pháp luật, hoặc lưu dữ liệu của người khác khi không có quyền.</li>
        <li>Tìm cách truy cập dữ liệu của nhà trọ khác, dò quét, tấn công hoặc làm quá tải hệ thống.</li>
        <li>Bán lại, cho thuê lại dịch vụ, hoặc sao chép phần mềm Stayly.</li>
        <li>Dùng chức năng gửi hóa đơn, tin nhắn để quấy rối hay gửi nội dung không liên quan đến việc thuê nhà.</li>
      </ul>

      <h2 id="so-huu">7. Quyền sở hữu</h2>
      <p>
        Dữ liệu bạn nhập thuộc về bạn. Bạn có thể yêu cầu bản xuất dữ liệu nhà trọ qua {mail}. Phần mềm, giao diện và thương hiệu Stayly thuộc về người vận hành
        Stayly.
      </p>

      <h2 id="cham-dut">8. Tạm khóa và chấm dứt</h2>
      <ul>
        <li>Bạn có thể ngừng dùng bất cứ lúc nào và yêu cầu xóa tài khoản, nhà trọ qua {mail}.</li>
        <li>
          Stayly có thể tạm khóa hoặc chấm dứt tài khoản khi bạn vi phạm Điều khoản này, khi có yêu cầu của cơ quan nhà nước có thẩm quyền, hoặc khi gói hết hạn
          như mục 3.
        </li>
        <li>Nếu Stayly ngừng hoạt động, chúng tôi sẽ báo trước ít nhất 30 ngày để bạn lấy dữ liệu.</li>
      </ul>

      <h2 id="trach-nhiem">9. Giới hạn trách nhiệm</h2>
      <ul>
        <li>
          Stayly nỗ lực để dịch vụ chạy ổn định và chính xác, nhưng có thể gián đoạn do bảo trì, sự cố của nhà cung cấp hoặc nguyên nhân ngoài khả năng kiểm
          soát. Bạn nên kiểm tra hóa đơn trước khi gửi cho người thuê.
        </li>
        <li>
          Trong phạm vi pháp luật cho phép, Stayly không chịu trách nhiệm về thiệt hại gián tiếp như mất doanh thu hay lợi nhuận, và tổng trách nhiệm của Stayly
          không vượt quá số tiền bạn đã trả cho Stayly trong 12 tháng trước khi phát sinh thiệt hại.
        </li>
      </ul>

      <h2 id="thay-doi">10. Thay đổi điều khoản</h2>
      <p>
        Khi Điều khoản thay đổi đáng kể, Stayly sẽ thông báo và đề nghị bạn đồng ý lại ở lần đăng nhập tiếp theo. Nếu không đồng ý, bạn có thể ngừng dùng và yêu
        cầu xuất hoặc xóa dữ liệu.
      </p>

      <h2 id="luat">11. Luật áp dụng</h2>
      <p>
        Điều khoản này theo pháp luật Việt Nam. Tranh chấp được giải quyết trước hết bằng thương lượng; nếu không thành, một bên có thể đưa ra Tòa án có thẩm
        quyền tại Việt Nam.
      </p>

      <h2 id="lien-he">12. Liên hệ</h2>
      <p>
        {LEGAL.operator} — {mail}
      </p>
    </>
  );
}

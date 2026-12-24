# Audio nhắc học (reminder call)

Thư mục này chứa **đúng 1 file cho mỗi khóa của app**: `reminder_ja.mp3`.

Đây là asset của **app**, không phải của package `reminder_call` — mỗi app dạy
ngôn ngữ khác nhau nên cần bản thu riêng. App phát file theo khóa đang học
(`language_course_code`); thiếu thì dùng ngôn ngữ của flavor (`ja`).

## Yêu cầu kỹ thuật

| Thuộc tính | Yêu cầu |
|---|---|
| Kênh | mono |
| Sample rate | 44.1 kHz |
| Codec / bitrate | mp3, 128 kbps |
| Độ dài | ≤ 30s (hiện 10–12s) |
| Cấu trúc | lặng 0,5s → câu → lặng 2s → câu lần 2 |
| Giọng | Brian (ElevenLabs `eleven-v4` qua fal), đọc bằng ngôn ngữ của khóa |

## Nội dung

| File | Câu đọc (2 lần) |
|---|---|
| `reminder_ja.mp3` | こんにちは!日本語を勉強する時間ですよ。今日は少しだけ。 |

## Ràng buộc

- Tên thư mục là hằng số, tham chiếu ở 2 nơi, **không có cơ chế đồng bộ tự động**:
  - Dart: `ReminderCallAudio.assetDirectory` (`packages/reminder_call/lib/data/reminder_call_audio.dart`)
  - Swift: `ReminderCallAudioPlayer.audioAssetDirectory` (`ios/Runner/`)
  - Test `packages/reminder_call/test/reminder_call_audio_test.dart` là chốt chặn.
- Thư mục phải được khai trong `flutter: assets:` của `pubspec.yaml` app, nếu
  không file sẽ không được đóng gói và cuộc gọi sẽ câm.
- BE không gửi thông tin audio nào trong payload (BE D2/D15): app tự chọn file
  theo khóa đang học.

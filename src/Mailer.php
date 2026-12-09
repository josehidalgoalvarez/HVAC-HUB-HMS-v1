<?php

declare(strict_types=1);

namespace App;

use PHPMailer\PHPMailer\PHPMailer;
use Throwable;

/**
 * Plain-text SMTP mailer wrapping PHPMailer. Fails closed when SMTP is unconfigured.
 */
class Mailer
{
    /** @var callable(string, string, string): bool|null */
    private static $testTransport = null;

    public static function setTestTransport(?callable $transport): void
    {
        self::$testTransport = $transport;
    }

    public static function send(string $to, string $subject, string $plainBody): bool
    {
        if (self::$testTransport !== null) {
            return (bool) (self::$testTransport)($to, $subject, $plainBody);
        }

        $host = trim((string) Config::get('smtp.host', ''));
        $port = (int) Config::get('smtp.port', 587);
        $user = trim((string) Config::get('smtp.user', ''));
        $pass = (string) Config::get('smtp.pass', '');
        $from = trim((string) Config::get('smtp.from', ''));
        $encryption = strtolower(trim((string) Config::get('smtp.encryption', 'tls')));

        if ($host === '' || $user === '' || $pass === '' || $from === '' || $port <= 0) {
            error_log('Mailer: SMTP settings missing; email not sent.');
            return false;
        }

        try {
            $mail = new PHPMailer(true);
            $mail->isSMTP();
            $mail->Host = $host;
            $mail->Port = $port;
            $mail->SMTPAuth = true;
            $mail->Username = $user;
            $mail->Password = $pass;

            if ($encryption === 'ssl' || $encryption === 'smtps') {
                $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
            } elseif ($encryption === 'none' || $encryption === 'off') {
                $mail->SMTPSecure = '';
                $mail->SMTPAutoTLS = false;
            } else {
                $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
            }

            $mail->CharSet = 'UTF-8';
            $mail->setFrom($from, 'HVACHome');
            $mail->addAddress($to);
            $mail->isHTML(false);
            $mail->Subject = $subject;
            $mail->Body = $plainBody;

            return $mail->send();
        } catch (Throwable) {
            error_log('Mailer: SMTP send failed.');
            return false;
        }
    }
}

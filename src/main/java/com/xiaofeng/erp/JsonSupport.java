package com.xiaofeng.erp;

import com.fasterxml.jackson.databind.ObjectMapper;

import java.sql.Date;
import java.sql.Time;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Arrays;
import java.util.List;

/**
 * JSON 与前端显示时间的公共工具。
 */
final class JsonSupport {
    static final ObjectMapper MAPPER = new ObjectMapper();

    private static final DateTimeFormatter DISPLAY = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final DateTimeFormatter DATE_DISPLAY = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final DateTimeFormatter TIME_DISPLAY = DateTimeFormatter.ofPattern("HH:mm");
    private static final List<DateTimeFormatter> INPUT_FORMATS = Arrays.asList(
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"),
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"),
            DateTimeFormatter.ISO_LOCAL_DATE_TIME
    );

    private JsonSupport() {
    }

    static String formatTime(Timestamp timestamp) {
        if (timestamp == null) {
            return null;
        }
        return timestamp.toLocalDateTime().format(DISPLAY);
    }

    static String formatTime(LocalDateTime time) {
        return time == null ? null : time.format(DISPLAY);
    }

    static String formatDate(Date date) {
        return date == null ? null : date.toLocalDate().format(DATE_DISPLAY);
    }

    static String formatDate(LocalDate date) {
        return date == null ? null : date.format(DATE_DISPLAY);
    }

    static String formatTimeOnly(Time time) {
        return time == null ? null : time.toLocalTime().format(TIME_DISPLAY);
    }

    static Date parseDate(String text) {
        if (text == null || text.trim().isEmpty()) {
            return null;
        }
        String value = text.trim();
        if (value.length() > 10 && (value.charAt(10) == 'T' || value.charAt(10) == ' ')) {
            value = value.substring(0, 10);
        }
        try {
            return Date.valueOf(LocalDate.parse(value, DATE_DISPLAY));
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    static Time parseTimeOnly(String text) {
        if (text == null || text.trim().isEmpty()) {
            return null;
        }
        String value = text.trim();
        try {
            if (value.length() == 5) {
                return Time.valueOf(LocalTime.parse(value, TIME_DISPLAY));
            }
            if (value.length() == 8) {
                return Time.valueOf(LocalTime.parse(value, DateTimeFormatter.ofPattern("HH:mm:ss")));
            }
        } catch (DateTimeParseException ignored) {
            // 非法时间按空值处理
        }
        return null;
    }

    static Timestamp parseTime(String text) {
        if (text == null || text.trim().isEmpty()) {
            return null;
        }
        String value = text.trim();
        if (value.length() >= 19 && value.charAt(10) == 'T') {
            value = value.substring(0, 19).replace('T', ' ');
        }
        if (value.length() == 16) {
            value = value + ":00";
        }
        if (value.matches("\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}")) {
            try {
                return Timestamp.valueOf(LocalDateTime.parse(value, INPUT_FORMATS.get(1)));
            } catch (DateTimeParseException ignored) {
                // 继续尝试
            }
        }
        for (DateTimeFormatter formatter : INPUT_FORMATS) {
            try {
                return Timestamp.valueOf(LocalDateTime.parse(value, formatter));
            } catch (DateTimeParseException ignored) {
                // 继续尝试
            }
        }
        return null;
    }
}

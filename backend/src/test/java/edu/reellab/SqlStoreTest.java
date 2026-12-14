package edu.reellab;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.reellab.service.SqlStore;
import java.sql.Clob;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import oracle.sql.TIMESTAMPTZ;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SqlStoreTest {
    private final ResultSet rs = mock(ResultSet.class);
    private final ResultSetMetaData metadata = mock(ResultSetMetaData.class);
    private final SqlStore store = new SqlStore(new JdbcTemplate() {
        @Override
        public <T> List<T> query(String sql, RowMapper<T> mapper, Object... args) {
            try { return List.of(mapper.mapRow(rs, 0)); }
            catch (SQLException error) { throw new AssertionError(error); }
        }
    });

    private void column(String label, int type) throws SQLException {
        when(rs.getMetaData()).thenReturn(metadata);
        when(metadata.getColumnCount()).thenReturn(1);
        when(metadata.getColumnLabel(1)).thenReturn(label);
        when(metadata.getColumnType(1)).thenReturn(type);
    }

    @ParameterizedTest
    @ValueSource(ints = {-101, Types.TIMESTAMP_WITH_TIMEZONE})
    void timestampWithZoneBecomesJsonString(int jdbcType) throws Exception {
        column("CREATED_AT", jdbcType);
        var time = OffsetDateTime.parse("2026-12-13T21:10:30+07:00");
        // Oracle's default getObject() returns this vendor object, not Timestamp.
        when(rs.getObject(1)).thenReturn(new TIMESTAMPTZ());
        when(rs.getObject(1, OffsetDateTime.class)).thenReturn(time);

        var row = store.one("SELECT created_at FROM videos");
        assertEquals(time.toString(), row.get("createdAt"));
        assertEquals("{\"createdAt\":\"2026-12-13T21:10:30+07:00\"}",
            new ObjectMapper().writeValueAsString(row));
    }

    @ParameterizedTest
    @ValueSource(ints = {Types.TIMESTAMP, -102})
    void timestampBecomesJsonString(int jdbcType) throws Exception {
        column("UPDATED_AT", jdbcType);
        var time = Timestamp.valueOf("2026-12-13 21:10:30");
        when(rs.getTimestamp(1)).thenReturn(time);
        assertEquals("2026-12-13T21:10:30", store.one("SELECT updated_at FROM videos").get("updatedAt"));
    }

    @Test
    void nullTimestampRemainsNull() throws Exception {
        column("CREATED_AT", -101);
        assertNull(store.one("SELECT created_at FROM videos").get("createdAt"));
    }

    @Test
    void captionClobStillBecomesText() throws Exception {
        column("CAPTION", Types.CLOB);
        Clob caption = mock(Clob.class);
        when(rs.getObject(1)).thenReturn(caption);
        when(caption.length()).thenReturn(5L);
        when(caption.getSubString(1, 5)).thenReturn("Hello");
        assertEquals(Map.of("caption", "Hello"), store.one("SELECT caption FROM videos"));
    }
    @Test void multipartLineEndingsAreConsistent() {
        assertEquals("សួស្តី\nEnglish\n",SqlStore.clob("សួស្តី\r\nEnglish\r").value());
    }
}

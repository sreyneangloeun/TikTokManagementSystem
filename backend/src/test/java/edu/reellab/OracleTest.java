package edu.reellab;

import edu.reellab.service.OracleService;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.List;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

class OracleTest {
    @Test void schemaCheck() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForList("SELECT table_name FROM user_tables", String.class))
            .thenReturn(List.of("USERS","VIDEOS","COMMENTS","VIDEO_LIKES","FOLLOWS","HASHTAGS","VIDEO_HASHTAGS","BOOKMARKS","NOTIFICATIONS"));
        assertTrue(new OracleService(jdbc).missingTables().isEmpty());
    }
    @Test void incompleteSchema() {
        assertEquals(9, new OracleService(mock(JdbcTemplate.class)).missingTables().size());
    }
}

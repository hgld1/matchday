# Wikipedia lists -> tools/raw/trivia.json. "titles" prints the articles whose page views are needed, "build" writes the file.
use strict; use warnings; use utf8; use JSON::PP; use Unicode::Normalize;
binmode STDOUT,':utf8'; binmode STDERR,':utf8';
sub slurp { open my $f,'<:raw',$_[0] or die "$_[0]: $!"; local $/; decode_json(<$f>) }
sub text { my $t=slurp("tools/raw/trivia/$_[0].json")->{parse}{wikitext}; $t=~s/<ref[^>]*\/>//g; $t=~s/<ref.*?<\/ref>//gs; $t=~s/&nbsp;/ /g; $t }
open my $bf,'<:utf8','tools/build.pl' or die; my ($map)=join('',<$bf>)=~/^my %short=(\(.*?\));/ms or die "no club names in build.pl"; my %short=eval $map; die $@ if $@;
sub club { my $n=shift; $n=~s/\s*A?\.?F\.?C\.?$//i; $short{$n}//$n }
sub fold { my $s=NFD(lc shift); $s=~s/\p{Mn}//g; $s=~s/ø/o/g; $s=~s/ł/l/g; $s }
# {{sortname|First|Last|article|sort key|dab=...}} -> name, article
sub person { my @a=split /\|/,shift; my %o; my @p; for (@a) { if (/^\s*(\w+)=(.*)/) { $o{$1}=$2 } else { s/^\s+|\s+$//g; push @p,$_ } }
  my $n="$p[0] $p[1]"; $n=~s/^\s+|\s+$//g; ($n, $p[2] || ($o{dab} ? "$n ($o{dab})" : $n)) }
sub table { my ($t,$caption)=@_; my ($b)=$t=~/\|\+[^\n]*$caption(.*?)\n\|\}/s or die "no table: $caption"; $b }

my %man;
for my $r (split /^\|-.*$/m, table(text('managers'),'Managers')) {
  my ($s)=$r=~/\{\{sortname\|([^{}]*)\}\}/ or next; my ($n,$art)=person($s); my ($nat)=$r=~/\{\{flagicon\|([^|}]*)/; my ($c)=$r=~/^\|\s*\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/m or next;
  my @d=$r=~/\{\{dts\|(?:format=dmy\|)?(\d{4}(?:\|\d+)?)/g; my @y=map{(split /\|/)[0]}@d; my @mo=map{((split /\|/)[1]//0)+0}@d; my $m=$man{$art}//={n=>$n,s=>[]}; $m->{c}=$nat if $nat;
  push @{$m->{s}},[club($c),($y[0]//0)+0,defined $y[1]?$y[1]+0:JSON::PP::null,$r=~/double dagger/i?1:0,$mo[0]//0,$mo[1]//0];
}
my %clubs; my $ct=text('clubs'); my ($first)=$ct=~/(\{\| class="wikitable sortable".*?\n\|\})/s;
for my $r (split /^\|-.*$/m,$first) { my ($art,$c)=$r=~/^\|\s*'*\[\[([^|\]]+)\|([^\]]+)\]\]/m or next; $r=~s/\{\{efn(?:[^{}]|\{\{[^{}]*\}\})*\}\}//g;
  my @cell=split /\n\|\|?/,$r; my ($n)=$cell[3]=~/(\d+)/; my ($place)=$r=~/\{\{Sort\|\d+\|(?!1st)/i; my @best=$r=~/\{\{Sort\|(\d+)\|\d+(?:st|nd|rd|th)/gi;
  $clubs{$art}={n=>club($c),seasons=>$n+0,best=>$best[-1]+0,town=>($cell[2]=~/\[\[(?:[^|\]]*\|)?([^\]]+)/)[0],up=>$r=~/Never relegated/?1:0,now=>$r=~/\d{4}–'''/?1:0} }

if ($ARGV[0] eq 'titles') {
  my %t=map{$_=>1}keys %man,keys %clubs; open my $f,'<:utf8','tools/raw/names.tsv' or die "run build.pl first"; while(<$f>){chomp;$t{(split /\t/)[0]}=1} print "$_\n" for sort keys %t; exit }

my (%v,%to);
for my $f (glob 'tools/raw/trivia/views_*.json') { my $q=slurp($f)->{query}; $to{$_->{from}}=$_->{to} for @{$q->{normalized}||[]},@{$q->{redirects}||[]};
  for my $p (@{$q->{pages}||[]}) { my $n=0; $n+=$_//0 for values %{$p->{pageviews}||{}}; $v{$p->{title}}=$n if $n>($v{$p->{title}}//0) } }
sub views { my $t=shift; for (1..3) { last unless $to{$t}; $t=$to{$t} } $v{$t}//0 }
my (%name,%fame); { open my $f,'<:utf8','tools/raw/names.tsv' or die; while(<$f>){chomp; my ($t,$n)=split /\t/; $fame{$n}=views($t); push @{$name{fold($t)}},$n; (my $s=$t)=~s/ \(.*//; push @{$name{fold($s)}},$n unless $s eq $t } }

# final tables of finished seasons: start year -> clubs from first to last
my %tables; for my $p (@{slurp('tools/raw/trivia/seasons.json')->{query}{pages}}) { my ($y)=$p->{title}=~/^(\d{4})/ or next; my $t=$p->{revisions}[0]{slots}{main}{content}//die "no page: $p->{title}"; $t=~s/<!--.*?-->//gs;
  my %n; while ($t=~/\|\s*name_(\w+)\s*=\s*\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g) { $n{$1}//=club($2) }
  my @o; if ($t=~/\|\s*team_order\s*=\s*([A-Z0-9, ]+)/) { @o=grep{length}split /[, ]+/,$1 } else { my %p; while ($t=~/\|\s*team(\d+)\s*=\s*(\w+)/g) { $p{$1}//=$2 } @o=map{$p{$_}}sort{$a<=>$b}keys %p }
  my @c=map{$n{$_}//die "$p->{title}: no name for $_"}@o; my $want=$y<1995?22:20; die "$p->{title}: ".@c." clubs" unless @c==$want; $tables{$y}=\@c }

my @lost; my %lists;
for (['boot','boot','Premier League Golden Boot winners'],['glove','glove','Golden Glove winners'],['season','season','Player of the Season winners']) {
  my ($k,$file,$cap)=@$_; my $t=text($file); my ($b)=$t=~/\|\+[^\n]*$cap(.*?)\n\|\}/s; ($b)=$t=~/(\{\|[^\n]*wikitable sortable.*?\n\|\})/s unless $b; my %s;
  # each winner with [season's start year, club]; a season with shared winners is written once, above them all
  my $y; while ($b=~/\[\[(\d{4})[–-]\d+ (?:FA )?Premier League|\{\{sortname\|([^{}]*)\}\}(.*?)(?=\{\{sortname|\n\|-|\z)/gs) { if ($1) { $y=$1+0; next } my $rest=$3; my ($n,$art)=person($2); my $m=$name{fold($art)}||$name{fold($n)}; my ($c)=$rest=~/\[\[[^|\]]*F\.?C\.?[^|\]]*\|([^\]]+)\]\]/;
    $m&&@$m==1 ? push @{$s{$m->[0]}},[$y,$c?club($c):JSON::PP::null] : push @lost,"$k: $n" }
  $lists{$k}=\%s }
# what players achieved, for the five-a-side grades: seasons in the PFA Premier League Team of the Year, and the Hall of Fame
my (%hon,%picks); for my $p (@{slurp('tools/raw/trivia/honours.json')->{query}{pages}}) { my $t=$p->{revisions}[0]{slots}{main}{content}//die "no page: $p->{title}"; $t=~s/<ref[^>]*\/>//g; $t=~s/<ref.*?<\/ref>//gs;
  my $who=sub { my ($art,$n)=@_; my $m=$name{fold($art)}||$name{fold($n//$art)}; $m&&@$m==1 ? $m->[0] : do { push @lost,"honours: $art"; undef } };
  if ($p->{title}=~/Hall of Fame/) { my ($b)=$t=~/===\s*Player inductees\s*===(.*?)\n===/s or die 'no hall of fame'; while ($b=~/^!\s*scope="?row"?[^\n]*?\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/mg) { my $n=$who->($1,$2) or next; $hon{$n}{hof}=1 } next }
  while ($t=~/\n===\s*(\d{4})[–-]\d+\s*===\n(.*?)(?=\n===[^=]|\n==[^=]|\z)/gs) { my ($y,$s)=($1+0,$2); next if $y<1992; my ($b)=$s=~/====\s*(?:FA )?Premier League\s*====(.*?)(?=\n====|\z)/s or die "$p->{title}: no team for $y";
    while ($b=~/^!\s*scope="?row"?[^\n]*?\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/mg) { $picks{$y}++; my $n=$who->($1,$2) or next; push @{$hon{$n}{toty}},$y } } }
for (keys %tables) { die "team of the year $_: ".($picks{$_}//0)." players" if ($picks{$_}//0)!=11 }
my %won; { my $t=text('champions'); for my $r (split /^\|-.*$/m,$t) { my ($y)=$r=~/\[\[(\d{4})[–-]\d+ (?:FA )?Premier League/ or next; next if $y<1992; my ($s)=$r=~/\{\{sortname\|([^{}]*)\}\}/ or next; my (undef,$art)=person($s); my ($c)=$r=~/\[\[[^|\]]*F\.?C\.?\|([^\]]+)\]\]/ or next; $won{$y}=[$art,club($c)] } }
my %champ=map{$_->[1]=>1}values %won; my %boss=map{$_->[0]=>1}values %won;
my $missing=grep{!$fame{$_}}keys %fame;
# one person can appear under two article names, so join them by name
my %by; for (sort keys %man) { my $x=$man{$_}; my $b=$by{$x->{n}}//={n=>$x->{n},s=>[],v=>0,won=>0}; $b->{c}//=$x->{c}; push @{$b->{s}},@{$x->{s}}; my $v=views($_); $b->{v}=$v if $v>$b->{v}; $b->{won}=1 if $boss{$_} } my @m=map{$by{$_}}sort keys %by; my @c=map{ my $x=$clubs{$_}; +{%$x,v=>views($_),won=>$champ{$x->{n}}?1:0} } sort keys %clubs;
open my $o,'>:raw','tools/raw/trivia.json' or die; print $o JSON::PP->new->utf8->canonical->encode({views=>\%fame,managers=>\@m,clubs=>\@c,lists=>\%lists,honours=>\%hon,tables=>\%tables,titles=>{map{my $a=$won{$_}[0]; $_=>$man{$a}?$man{$a}{n}:$a}keys %won}}),"\n"; close $o;
print scalar(@m)," managers, ",scalar(@c)," clubs, ",scalar(keys %won)," title seasons, ",join(', ',map{"$_ ".keys %{$lists{$_}}}sort keys %lists),"; no views: $missing players, ",scalar(grep{!$_->{v}}@m)," managers\n";
for my $x (@c) { my @p=map{my $y=$_; my ($i)=grep{$tables{$y}[$_] eq $x->{n}}0..$#{$tables{$y}}; defined $i?$i+1:()}keys %tables; my ($b)=sort{$a<=>$b}@p; my $n=@p+$x->{now}; print "TABLES DISAGREE: $x->{n} best ",$b//'-'," vs $x->{best}, seasons $n vs $x->{seasons}\n" if ($b//0)!=$x->{best}||$n!=$x->{seasons} }
for my $y (keys %tables) { print "TABLES DISAGREE: $y champions\n" if $won{$y} && $won{$y}[1] ne $tables{$y}[0] }
print "Not matched to a player: ",join('; ',@lost),"\n" if @lost;
print "Champions: ",join(', ',sort keys %champ),"\nBosses: ",join(', ',sort keys %boss),"\n";
